import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

const adjustSchema = z.object({
  allowances: z.coerce.number().min(0).optional(),
  otherDeductions: z.coerce.number().min(0).optional(),
  overtimeHours: z.coerce.number().min(0).optional(),
})

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; recordId: string }> }
) {
  try {
    const session = await requirePermission("payroll:process")
    const { id, recordId } = await params
    const body = await req.json()
    const validated = adjustSchema.parse(body)

    const period = await prisma.payrollPeriod.findUnique({ where: { id } })
    if (!period || period.status !== "PROCESSING") {
      return errorResponse("Can only adjust records in PROCESSING periods", 400)
    }

    const record = await prisma.payrollRecord.findUnique({
      where: { id: recordId },
      include: { employee: true },
    })

    if (!record || record.periodId !== id) {
      return errorResponse("Payroll record not found", 404)
    }

    // Recalculate based on adjustments
    const compensationRate = Number(record.employee.compensationRate)
    const totalWorkingDays = getWorkingDays(period.startDate, period.endDate)
    const overtimeHours = validated.overtimeHours ?? Number(record.overtimeHours)
    const allowances = validated.allowances ?? Number(record.allowances)
    const otherDeductions = validated.otherDeductions ?? Number(record.otherDeductions)

    const hourlyRate = totalWorkingDays > 0 ? compensationRate / totalWorkingDays / 8 : 0
    const overtimePay = Math.round(overtimeHours * hourlyRate * 1.25 * 100) / 100

    const grossPay = Math.round((Number(record.basePay) + overtimePay + allowances) * 100) / 100
    const totalDeductions = Math.round(
      (Number(record.lateDeductions) +
        Number(record.undertimeDeductions) +
        Number(record.cashAdvanceDeductions) +
        otherDeductions) * 100
    ) / 100
    const netPay = Math.max(0, Math.round((grossPay - totalDeductions) * 100) / 100)

    const updated = await prisma.payrollRecord.update({
      where: { id: recordId },
      data: {
        status: "ADJUSTED",
        allowances,
        otherDeductions,
        overtimeHours,
        overtimePay,
        grossPay,
        netPay,
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.ADJUST,
      module: AuditModule.PAYROLL,
      targetId: recordId,
      details: { periodId: id, adjustments: validated },
    })

    return jsonResponse({ data: updated })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}

function getWorkingDays(start: Date, end: Date): number {
  let count = 0
  const current = new Date(start)
  while (current <= end) {
    const day = current.getDay()
    if (day !== 0 && day !== 6) count++
    current.setDate(current.getDate() + 1)
  }
  return count
}
