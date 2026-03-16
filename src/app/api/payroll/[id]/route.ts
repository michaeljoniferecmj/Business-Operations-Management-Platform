import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("payroll:view")
    const { id } = await params

    const period = await prisma.payrollPeriod.findUnique({
      where: { id },
      include: {
        createdBy: { select: { name: true } },
        approvedBy: { select: { name: true } },
        records: {
          include: {
            employee: {
              select: { firstName: true, lastName: true, employeeCode: true, department: true, position: true },
            },
          },
          orderBy: { employee: { lastName: "asc" } },
        },
      },
    })

    if (!period) {
      return errorResponse("Payroll period not found", 404)
    }

    // Compute summary totals
    const totals = period.records.reduce(
      (acc, r) => ({
        totalGross: acc.totalGross + Number(r.grossPay),
        totalNet: acc.totalNet + Number(r.netPay),
        totalDeductions:
          acc.totalDeductions +
          Number(r.lateDeductions) +
          Number(r.undertimeDeductions) +
          Number(r.cashAdvanceDeductions) +
          Number(r.otherDeductions),
        employeeCount: acc.employeeCount + 1,
      }),
      { totalGross: 0, totalNet: 0, totalDeductions: 0, employeeCount: 0 }
    )

    return jsonResponse({ data: { ...period, totals } })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("payroll:approve")
    const { id } = await params
    const body = await req.json()
    const { status } = body

    const period = await prisma.payrollPeriod.findUnique({ where: { id } })
    if (!period) {
      return errorResponse("Payroll period not found", 404)
    }

    // Enforce status transitions
    const validTransitions: Record<string, string[]> = {
      DRAFT: ["PROCESSING"],
      PROCESSING: ["APPROVED"],
      APPROVED: ["PAID"],
    }

    const allowed = validTransitions[period.status] || []
    if (!allowed.includes(status)) {
      return errorResponse(
        `Cannot transition from ${period.status} to ${status}`,
        400
      )
    }

    const updateData: any = { status }

    if (status === "APPROVED") {
      updateData.approvedById = session.user.id
      updateData.approvedAt = new Date()

      // Finalize all records
      await prisma.payrollRecord.updateMany({
        where: { periodId: id },
        data: { status: "FINALIZED" },
      })
    }

    const updated = await prisma.payrollPeriod.update({
      where: { id },
      data: updateData,
    })

    await createAuditLog({
      userId: session.user.id,
      action: status === "APPROVED" ? AuditAction.APPROVE : AuditAction.UPDATE,
      module: AuditModule.PAYROLL,
      targetId: id,
      details: { from: period.status, to: status },
    })

    return jsonResponse({ data: updated })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("payroll:create")
    const { id } = await params

    const period = await prisma.payrollPeriod.findUnique({ where: { id } })
    if (!period) {
      return errorResponse("Payroll period not found", 404)
    }

    if (period.status !== "DRAFT") {
      return errorResponse("Only DRAFT periods can be deleted", 400)
    }

    await prisma.payrollPeriod.delete({ where: { id } })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.DELETE,
      module: AuditModule.PAYROLL,
      targetId: id,
      details: { name: period.name },
    })

    return jsonResponse({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}
