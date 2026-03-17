import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse, getBranchFilter } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { Role } from "@prisma/client"
import { z } from "zod"

const createCashAdvanceSchema = z.object({
  employeeId: z.string().min(1, "Employee is required"),
  requestedAmount: z.coerce.number().positive("Requested amount must be greater than zero"),
  reason: z.string().max(500).optional(),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("cash-advances:view")
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10")
    const status = searchParams.get("status") || ""
    const employeeId = searchParams.get("employeeId") || ""

    const where: any = {}

    // Branch filter via employee relation
    const branchFilter = getBranchFilter(session)
    if (branchFilter.branchId) {
      where.employee = { ...where.employee, branchId: branchFilter.branchId }
    }

    // EMPLOYEE role sees own only
    const role = session.user.role as Role
    if (role === "EMPLOYEE") {
      where.employee = { ...where.employee, user: { id: session.user.id } }
    }

    if (status) where.status = status
    if (employeeId) where.employeeId = employeeId

    const [data, total] = await Promise.all([
      prisma.cashAdvance.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          employee: { select: { firstName: true, lastName: true, employeeCode: true, department: true } },
          approvedBy: { select: { name: true } },
        },
      }),
      prisma.cashAdvance.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("cash-advances:create")
    const body = await req.json()
    const validated = createCashAdvanceSchema.parse(body)

    // Verify employee exists
    const employee = await prisma.employee.findUnique({
      where: { id: validated.employeeId },
    })
    if (!employee) {
      return errorResponse("Employee not found", 404)
    }

    const cashAdvance = await prisma.cashAdvance.create({
      data: {
        employeeId: validated.employeeId,
        requestedAmount: validated.requestedAmount,
        remainingBalance: 0,
        reason: validated.reason || null,
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.CREATE,
      module: AuditModule.CASH_ADVANCE,
      targetId: cashAdvance.id,
      details: {
        employeeName: `${employee.firstName} ${employee.lastName}`,
        amount: validated.requestedAmount,
      },
    })

    return jsonResponse({ data: cashAdvance }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
