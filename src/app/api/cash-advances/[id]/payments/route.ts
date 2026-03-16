import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("cash-advances:view")
    const { id } = await params

    const payments = await prisma.cashAdvancePayment.findMany({
      where: { cashAdvanceId: id },
      orderBy: { createdAt: "desc" },
      include: {
        payrollRecord: {
          select: { period: { select: { name: true } } },
        },
      },
    })

    return jsonResponse({ data: payments })
  } catch (error) {
    return handleApiError(error)
  }
}

const addPaymentSchema = z.object({
  amount: z.coerce.number().positive("Payment amount must be greater than zero"),
  notes: z.string().max(500).optional(),
})

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("cash-advances:create")
    const { id } = await params
    const body = await req.json()
    const validated = addPaymentSchema.parse(body)

    const ca = await prisma.cashAdvance.findUnique({ where: { id } })
    if (!ca) {
      return errorResponse("Cash advance not found", 404)
    }

    if (!["PARTIALLY_PAID", "APPROVED"].includes(ca.status)) {
      return errorResponse("Can only add payments to active cash advances", 400)
    }

    const remaining = Number(ca.remainingBalance)
    if (validated.amount > remaining) {
      return errorResponse(`Payment amount exceeds remaining balance of ${remaining}`, 400)
    }

    const newBalance = Math.round((remaining - validated.amount) * 100) / 100
    const newStatus = newBalance <= 0 ? "FULLY_PAID" : "PARTIALLY_PAID"

    const [payment] = await prisma.$transaction([
      prisma.cashAdvancePayment.create({
        data: {
          cashAdvanceId: id,
          amount: validated.amount,
          notes: validated.notes || null,
        },
      }),
      prisma.cashAdvance.update({
        where: { id },
        data: {
          remainingBalance: newBalance,
          status: newStatus,
        },
      }),
    ])

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.UPDATE,
      module: AuditModule.CASH_ADVANCE,
      targetId: id,
      details: { paymentAmount: validated.amount, newBalance, newStatus },
    })

    return jsonResponse({ data: payment }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
