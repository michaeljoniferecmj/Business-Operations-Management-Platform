/**
 * Pure payroll computation utilities — no Prisma imports.
 * All monetary values are plain numbers (representing currency).
 */

export interface AttendanceSummary {
  daysWorked: number
  daysAbsent: number
  totalLateMinutes: number
  totalUndertimeMinutes: number
}

export interface PayrollInput {
  compensationRate: number
  employmentType: string
  attendance: AttendanceSummary
  overtimeHours: number
  allowances: number
  cashAdvanceBalance: number
  totalWorkingDays: number
}

export interface PayrollBreakdown {
  basePay: number
  overtimePay: number
  allowances: number
  lateDeductions: number
  undertimeDeductions: number
  cashAdvanceDeductions: number
  otherDeductions: number
  grossPay: number
  netPay: number
  daysWorked: number
  daysAbsent: number
  totalLateMinutes: number
  totalUndertimeMinutes: number
  overtimeHours: number
}

export function getWorkingDaysInPeriod(startDate: Date, endDate: Date): number {
  let count = 0
  const current = new Date(startDate)
  while (current <= endDate) {
    const day = current.getDay()
    if (day !== 0 && day !== 6) {
      count++
    }
    current.setDate(current.getDate() + 1)
  }
  return count
}

export function aggregateAttendanceForPeriod(
  records: Array<{
    status: string
    lateMinutes: number
    undertimeMinutes: number
  }>
): AttendanceSummary {
  let daysWorked = 0
  let daysAbsent = 0
  let totalLateMinutes = 0
  let totalUndertimeMinutes = 0

  for (const record of records) {
    if (record.status === "ABSENT") {
      daysAbsent++
    } else if (record.status === "HALF_DAY") {
      daysWorked += 0.5
      daysAbsent += 0.5
    } else {
      daysWorked++
    }
    totalLateMinutes += record.lateMinutes
    totalUndertimeMinutes += record.undertimeMinutes
  }

  return { daysWorked, daysAbsent, totalLateMinutes, totalUndertimeMinutes }
}

export function calculateBasePay(
  compensationRate: number,
  employmentType: string,
  daysWorked: number,
  totalWorkingDays: number
): number {
  if (employmentType === "FULL_TIME") {
    return compensationRate
  }
  // Part-time, contract, intern: prorated
  if (totalWorkingDays === 0) return 0
  return (compensationRate / totalWorkingDays) * daysWorked
}

export function calculateLateDeduction(
  compensationRate: number,
  totalWorkingDays: number,
  totalLateMinutes: number
): number {
  if (totalWorkingDays === 0 || totalLateMinutes === 0) return 0
  const minuteRate = compensationRate / totalWorkingDays / 8 / 60
  return round2(minuteRate * totalLateMinutes)
}

export function calculateUndertimeDeduction(
  compensationRate: number,
  totalWorkingDays: number,
  totalUndertimeMinutes: number
): number {
  if (totalWorkingDays === 0 || totalUndertimeMinutes === 0) return 0
  const minuteRate = compensationRate / totalWorkingDays / 8 / 60
  return round2(minuteRate * totalUndertimeMinutes)
}

export function calculateOvertimePay(
  compensationRate: number,
  totalWorkingDays: number,
  overtimeHours: number
): number {
  if (totalWorkingDays === 0 || overtimeHours === 0) return 0
  const hourlyRate = compensationRate / totalWorkingDays / 8
  return round2(overtimeHours * hourlyRate * 1.25)
}

export function computePayrollForEmployee(input: PayrollInput): PayrollBreakdown {
  const {
    compensationRate,
    employmentType,
    attendance,
    overtimeHours,
    allowances,
    cashAdvanceBalance,
    totalWorkingDays,
  } = input

  const basePay = calculateBasePay(compensationRate, employmentType, attendance.daysWorked, totalWorkingDays)
  const overtimePay = calculateOvertimePay(compensationRate, totalWorkingDays, overtimeHours)
  const lateDeductions = calculateLateDeduction(compensationRate, totalWorkingDays, attendance.totalLateMinutes)
  const undertimeDeductions = calculateUndertimeDeduction(compensationRate, totalWorkingDays, attendance.totalUndertimeMinutes)

  const grossPay = round2(basePay + overtimePay + allowances)
  const totalDeductions = round2(lateDeductions + undertimeDeductions + cashAdvanceBalance)
  const netPay = round2(grossPay - totalDeductions)

  return {
    basePay: round2(basePay),
    overtimePay: round2(overtimePay),
    allowances: round2(allowances),
    lateDeductions,
    undertimeDeductions,
    cashAdvanceDeductions: round2(cashAdvanceBalance),
    otherDeductions: 0,
    grossPay,
    netPay: Math.max(0, netPay),
    daysWorked: attendance.daysWorked,
    daysAbsent: attendance.daysAbsent,
    totalLateMinutes: attendance.totalLateMinutes,
    totalUndertimeMinutes: attendance.totalUndertimeMinutes,
    overtimeHours,
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}
