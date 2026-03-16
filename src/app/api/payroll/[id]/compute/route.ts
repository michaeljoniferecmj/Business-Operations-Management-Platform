import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import {
  computePayrollForEmployee,
  aggregateAttendanceForPeriod,
  getWorkingDaysInPeriod,
} from "@/lib/payroll-compute"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("payroll:process")
    const { id } = await params

    const period = await prisma.payrollPeriod.findUnique({ where: { id } })
    if (!period) {
      return errorResponse("Payroll period not found", 404)
    }

    if (period.status !== "DRAFT" && period.status !== "PROCESSING") {
      return errorResponse("Can only compute payroll for DRAFT or PROCESSING periods", 400)
    }

    const totalWorkingDays = getWorkingDaysInPeriod(period.startDate, period.endDate)

    // Get all active employees
    const employees = await prisma.employee.findMany({
      where: { employmentStatus: "ACTIVE" },
    })

    const results = []

    for (const emp of employees) {
      // Fetch attendance records in the period
      const attendanceRecords = await prisma.attendanceRecord.findMany({
        where: {
          employeeId: emp.id,
          date: { gte: period.startDate, lte: period.endDate },
        },
      })

      const attendance = aggregateAttendanceForPeriod(attendanceRecords)

      // Get outstanding cash advance balance (oldest first deduction)
      const cashAdvances = await prisma.cashAdvance.findMany({
        where: {
          employeeId: emp.id,
          status: { in: ["APPROVED", "PARTIALLY_PAID"] },
          remainingBalance: { gt: 0 },
        },
        orderBy: { createdAt: "asc" },
      })

      const totalCashAdvanceBalance = cashAdvances.reduce(
        (sum, ca) => sum + Number(ca.remainingBalance),
        0
      )

      const breakdown = computePayrollForEmployee({
        compensationRate: Number(emp.compensationRate),
        employmentType: emp.employmentType,
        attendance,
        overtimeHours: 0,
        allowances: 0,
        cashAdvanceBalance: totalCashAdvanceBalance,
        totalWorkingDays,
      })

      // Upsert payroll record
      const record = await prisma.payrollRecord.upsert({
        where: {
          periodId_employeeId: { periodId: id, employeeId: emp.id },
        },
        update: {
          status: "COMPUTED",
          basePay: breakdown.basePay,
          overtimePay: breakdown.overtimePay,
          allowances: breakdown.allowances,
          lateDeductions: breakdown.lateDeductions,
          undertimeDeductions: breakdown.undertimeDeductions,
          cashAdvanceDeductions: breakdown.cashAdvanceDeductions,
          otherDeductions: breakdown.otherDeductions,
          grossPay: breakdown.grossPay,
          netPay: breakdown.netPay,
          daysWorked: breakdown.daysWorked,
          daysAbsent: breakdown.daysAbsent,
          totalLateMinutes: breakdown.totalLateMinutes,
          totalUndertimeMinutes: breakdown.totalUndertimeMinutes,
          overtimeHours: breakdown.overtimeHours,
        },
        create: {
          periodId: id,
          employeeId: emp.id,
          status: "COMPUTED",
          basePay: breakdown.basePay,
          overtimePay: breakdown.overtimePay,
          allowances: breakdown.allowances,
          lateDeductions: breakdown.lateDeductions,
          undertimeDeductions: breakdown.undertimeDeductions,
          cashAdvanceDeductions: breakdown.cashAdvanceDeductions,
          otherDeductions: breakdown.otherDeductions,
          grossPay: breakdown.grossPay,
          netPay: breakdown.netPay,
          daysWorked: breakdown.daysWorked,
          daysAbsent: breakdown.daysAbsent,
          totalLateMinutes: breakdown.totalLateMinutes,
          totalUndertimeMinutes: breakdown.totalUndertimeMinutes,
          overtimeHours: breakdown.overtimeHours,
        },
      })

      results.push(record)
    }

    // Update period status to PROCESSING
    await prisma.payrollPeriod.update({
      where: { id },
      data: { status: "PROCESSING" },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.COMPUTE,
      module: AuditModule.PAYROLL,
      targetId: id,
      details: { employeesProcessed: results.length },
    })

    return jsonResponse({
      data: { recordsProcessed: results.length },
    })
  } catch (error) {
    return handleApiError(error)
  }
}
