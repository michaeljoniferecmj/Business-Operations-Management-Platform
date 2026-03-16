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

    const cashAdvance = await prisma.cashAdvance.findUnique({
      where: { id },
      include: {
        employee: {
          select: { firstName: true, lastName: true, employeeCode: true, department: true, position: true },
        },
        approvedBy: { select: { name: true } },
        payments: {
          orderBy: { createdAt: "desc" },
          include: {
            payrollRecord: {
              select: { period: { select: { name: true } } },
            },
          },
        },
      },
    })

    if (!cashAdvance) {
      return errorResponse("Cash advance not found", 404)
    }

    return jsonResponse({ data: cashAdvance })
  } catch (error) {
    return handleApiError(error)
  }
}

const actionSchema = z.object({
  action: z.enum(["approve", "reject", "disburse", "cancel"]),
  approvedAmount: z.coerce.number().positive().optional(),
  releasedAmount: z.coerce.number().positive().optional(),
})

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await req.json()
    const validated = actionSchema.parse(body)

    const ca = await prisma.cashAdvance.findUnique({ where: { id } })
    if (!ca) {
      return errorResponse("Cash advance not found", 404)
    }

    switch (validated.action) {
      case "approve": {
        const session = await requirePermission("cash-advances:approve")
        if (ca.status !== "PENDING") {
          return errorResponse("Can only approve PENDING cash advances", 400)
        }
        const approvedAmt = validated.approvedAmount || Number(ca.requestedAmount)
        const updated = await prisma.cashAdvance.update({
          where: { id },
          data: {
            status: "APPROVED",
            approvedAmount: approvedAmt,
            approvedById: session.user.id,
            approvedAt: new Date(),
          },
        })
        await createAuditLog({
          userId: session.user.id,
          action: AuditAction.APPROVE,
          module: AuditModule.CASH_ADVANCE,
          targetId: id,
          details: { approvedAmount: approvedAmt },
        })
        return jsonResponse({ data: updated })
      }

      case "reject": {
        const session = await requirePermission("cash-advances:approve")
        if (ca.status !== "PENDING") {
          return errorResponse("Can only reject PENDING cash advances", 400)
        }
        const updated = await prisma.cashAdvance.update({
          where: { id },
          data: {
            status: "REJECTED",
            approvedById: session.user.id,
            approvedAt: new Date(),
          },
        })
        await createAuditLog({
          userId: session.user.id,
          action: AuditAction.REJECT,
          module: AuditModule.CASH_ADVANCE,
          targetId: id,
        })
        return jsonResponse({ data: updated })
      }

      case "disburse": {
        const session = await requirePermission("cash-advances:approve")
        if (ca.status !== "APPROVED") {
          return errorResponse("Can only disburse APPROVED cash advances", 400)
        }
        const releasedAmt = validated.releasedAmount || Number(ca.approvedAmount)
        const updated = await prisma.cashAdvance.update({
          where: { id },
          data: {
            status: "PARTIALLY_PAID",
            releasedAmount: releasedAmt,
            remainingBalance: releasedAmt,
            disbursedAt: new Date(),
          },
        })
        await createAuditLog({
          userId: session.user.id,
          action: AuditAction.DISBURSE,
          module: AuditModule.CASH_ADVANCE,
          targetId: id,
          details: { releasedAmount: releasedAmt },
        })
        return jsonResponse({ data: updated })
      }

      case "cancel": {
        const session = await requirePermission("cash-advances:approve")
        if (!["PENDING", "APPROVED"].includes(ca.status)) {
          return errorResponse("Can only cancel PENDING or APPROVED cash advances", 400)
        }
        const updated = await prisma.cashAdvance.update({
          where: { id },
          data: { status: "CANCELLED" },
        })
        await createAuditLog({
          userId: session.user.id,
          action: AuditAction.UPDATE,
          module: AuditModule.CASH_ADVANCE,
          targetId: id,
          details: { action: "cancel" },
        })
        return jsonResponse({ data: updated })
      }

      default:
        return errorResponse("Invalid action", 400)
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
