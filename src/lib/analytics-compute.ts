import { prisma } from "@/lib/db"
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  subDays,
  subMonths,
  format,
  differenceInDays,
  eachDayOfInterval,
  eachWeekOfInterval,
  eachMonthOfInterval,
} from "date-fns"
import { Prisma } from "@prisma/client"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SalesTrendPoint {
  date: string
  revenue: number
  count: number
  avgOrderValue: number
}

export interface AttendanceTrendPoint {
  date: string
  present: number
  absent: number
  late: number
  onLeave: number
  total: number
  attendanceRate: number
}

export interface PayrollSummary {
  totalGross: number
  totalNet: number
  totalDeductions: number
  employeeCount: number
  avgNetPay: number
  periods: {
    id: string
    name: string
    startDate: string
    endDate: string
    status: string
    totalNet: number
    recordCount: number
  }[]
}

export interface InventoryHealth {
  totalItems: number
  activeItems: number
  outOfStock: number
  lowStock: number
  totalStockValue: number
  categories: { name: string; count: number; value: number }[]
}

export interface OverviewMetrics {
  sales: {
    today: number
    thisWeek: number
    thisMonth: number
    trend: number // percentage change vs last month
  }
  attendance: {
    todayRate: number
    weekAvg: number
  }
  inventory: {
    healthScore: number
    alerts: number
  }
  payroll: {
    lastPeriodTotal: number
    pendingCount: number
  }
  employees: {
    activeCount: number
    departmentBreakdown: { department: string; count: number }[]
  }
}

export interface PeriodComparisonResult {
  current: Record<string, number>
  previous: Record<string, number>
  changes: {
    field: string
    currentValue: number
    previousValue: number
    changePercent: number
  }[]
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function toNumber(val: Prisma.Decimal | number | string | null | undefined): number {
  if (val === null || val === undefined) return 0
  return Number(val)
}

function safeDivide(numerator: number, denominator: number): number {
  if (denominator === 0) return 0
  return numerator / denominator
}

function percentChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0
  return ((current - previous) / previous) * 100
}

type PeriodType = "daily" | "weekly" | "monthly"

function formatPeriodKey(date: Date, periodType: PeriodType): string {
  switch (periodType) {
    case "daily":
      return format(date, "yyyy-MM-dd")
    case "weekly":
      return format(startOfWeek(date, { weekStartsOn: 1 }), "yyyy-MM-dd")
    case "monthly":
      return format(date, "yyyy-MM")
  }
}

function buildBranchWhere(branchId?: string): { branchId?: string } {
  if (!branchId) return {}
  return { branchId }
}

// ---------------------------------------------------------------------------
// computeSalesTrend
// ---------------------------------------------------------------------------

export async function computeSalesTrend(
  periodType: PeriodType,
  startDate: Date,
  endDate: Date,
  branchId?: string
): Promise<SalesTrendPoint[]> {
  const sales = await prisma.saleRecord.findMany({
    where: {
      date: { gte: startDate, lte: endDate },
      ...buildBranchWhere(branchId),
    },
    select: {
      date: true,
      totalAmount: true,
    },
  })

  // Group by period
  const buckets = new Map<string, { revenue: number; count: number }>()

  // Pre-fill buckets for all periods so there are no gaps
  let intervals: Date[]
  switch (periodType) {
    case "daily":
      intervals = eachDayOfInterval({ start: startDate, end: endDate })
      break
    case "weekly":
      intervals = eachWeekOfInterval({ start: startDate, end: endDate }, { weekStartsOn: 1 })
      break
    case "monthly":
      intervals = eachMonthOfInterval({ start: startDate, end: endDate })
      break
  }
  for (const d of intervals) {
    buckets.set(formatPeriodKey(d, periodType), { revenue: 0, count: 0 })
  }

  for (const sale of sales) {
    const key = formatPeriodKey(new Date(sale.date), periodType)
    const bucket = buckets.get(key) ?? { revenue: 0, count: 0 }
    bucket.revenue += toNumber(sale.totalAmount)
    bucket.count += 1
    buckets.set(key, bucket)
  }

  const result: SalesTrendPoint[] = []
  for (const [date, { revenue, count }] of buckets) {
    result.push({
      date,
      revenue: Math.round(revenue * 100) / 100,
      count,
      avgOrderValue: Math.round(safeDivide(revenue, count) * 100) / 100,
    })
  }

  result.sort((a, b) => a.date.localeCompare(b.date))
  return result
}

// ---------------------------------------------------------------------------
// computeAttendanceTrend
// ---------------------------------------------------------------------------

export async function computeAttendanceTrend(
  periodType: PeriodType,
  startDate: Date,
  endDate: Date,
  branchId?: string
): Promise<AttendanceTrendPoint[]> {
  const branchWhere = branchId ? { branchId } : {}

  const records = await prisma.attendanceRecord.findMany({
    where: {
      date: { gte: startDate, lte: endDate },
      ...branchWhere,
    },
    select: {
      date: true,
      status: true,
    },
  })

  // Pre-fill buckets
  const buckets = new Map<
    string,
    { present: number; absent: number; late: number; onLeave: number; total: number }
  >()

  let intervals: Date[]
  switch (periodType) {
    case "daily":
      intervals = eachDayOfInterval({ start: startDate, end: endDate })
      break
    case "weekly":
      intervals = eachWeekOfInterval({ start: startDate, end: endDate }, { weekStartsOn: 1 })
      break
    case "monthly":
      intervals = eachMonthOfInterval({ start: startDate, end: endDate })
      break
  }
  for (const d of intervals) {
    buckets.set(formatPeriodKey(d, periodType), {
      present: 0,
      absent: 0,
      late: 0,
      onLeave: 0,
      total: 0,
    })
  }

  for (const rec of records) {
    const key = formatPeriodKey(new Date(rec.date), periodType)
    const bucket = buckets.get(key) ?? {
      present: 0,
      absent: 0,
      late: 0,
      onLeave: 0,
      total: 0,
    }
    bucket.total += 1
    switch (rec.status) {
      case "PRESENT":
      case "HALF_DAY":
        bucket.present += 1
        break
      case "ABSENT":
        bucket.absent += 1
        break
      case "LATE":
        bucket.late += 1
        break
      case "ON_LEAVE":
        bucket.onLeave += 1
        break
    }
    buckets.set(key, bucket)
  }

  const result: AttendanceTrendPoint[] = []
  for (const [date, b] of buckets) {
    result.push({
      date,
      present: b.present,
      absent: b.absent,
      late: b.late,
      onLeave: b.onLeave,
      total: b.total,
      attendanceRate: Math.round(safeDivide(b.present + b.late, b.total) * 10000) / 100,
    })
  }

  result.sort((a, b) => a.date.localeCompare(b.date))
  return result
}

// ---------------------------------------------------------------------------
// computePayrollSummary
// ---------------------------------------------------------------------------

export async function computePayrollSummary(
  startDate: Date,
  endDate: Date,
  branchId?: string
): Promise<PayrollSummary> {
  const branchWhere = branchId ? { branchId } : {}

  const periods = await prisma.payrollPeriod.findMany({
    where: {
      status: { in: ["APPROVED", "PAID"] },
      startDate: { gte: startDate },
      endDate: { lte: endDate },
      ...branchWhere,
    },
    include: {
      records: {
        select: {
          grossPay: true,
          netPay: true,
          lateDeductions: true,
          undertimeDeductions: true,
          cashAdvanceDeductions: true,
          otherDeductions: true,
          employeeId: true,
        },
      },
    },
    orderBy: { startDate: "asc" },
  })

  let totalGross = 0
  let totalNet = 0
  let totalDeductions = 0
  const employeeIds = new Set<string>()

  const periodSummaries = periods.map((period) => {
    let periodNet = 0
    for (const rec of period.records) {
      const gross = toNumber(rec.grossPay)
      const net = toNumber(rec.netPay)
      const deductions =
        toNumber(rec.lateDeductions) +
        toNumber(rec.undertimeDeductions) +
        toNumber(rec.cashAdvanceDeductions) +
        toNumber(rec.otherDeductions)

      totalGross += gross
      totalNet += net
      totalDeductions += deductions
      periodNet += net
      employeeIds.add(rec.employeeId)
    }

    return {
      id: period.id,
      name: period.name,
      startDate: format(period.startDate, "yyyy-MM-dd"),
      endDate: format(period.endDate, "yyyy-MM-dd"),
      status: period.status,
      totalNet: Math.round(periodNet * 100) / 100,
      recordCount: period.records.length,
    }
  })

  return {
    totalGross: Math.round(totalGross * 100) / 100,
    totalNet: Math.round(totalNet * 100) / 100,
    totalDeductions: Math.round(totalDeductions * 100) / 100,
    employeeCount: employeeIds.size,
    avgNetPay: Math.round(safeDivide(totalNet, employeeIds.size) * 100) / 100,
    periods: periodSummaries,
  }
}

// ---------------------------------------------------------------------------
// computeInventoryHealth
// ---------------------------------------------------------------------------

export async function computeInventoryHealth(
  branchId?: string
): Promise<InventoryHealth> {
  const branchWhere = branchId ? { branchId } : {}

  const items = await prisma.inventoryItem.findMany({
    where: branchWhere,
    select: {
      id: true,
      currentStock: true,
      costPrice: true,
      reorderThreshold: true,
      isActive: true,
      category: true,
    },
  })

  let totalItems = items.length
  let activeItems = 0
  let outOfStock = 0
  let lowStock = 0
  let totalStockValue = 0

  const categoryMap = new Map<string, { count: number; value: number }>()

  for (const item of items) {
    if (item.isActive) activeItems++
    if (item.currentStock === 0) outOfStock++
    if (item.currentStock > 0 && item.currentStock <= item.reorderThreshold) lowStock++

    const value = item.currentStock * toNumber(item.costPrice)
    totalStockValue += value

    const cat = categoryMap.get(item.category) ?? { count: 0, value: 0 }
    cat.count += 1
    cat.value += value
    categoryMap.set(item.category, cat)
  }

  const categories = Array.from(categoryMap.entries()).map(([name, data]) => ({
    name,
    count: data.count,
    value: Math.round(data.value * 100) / 100,
  }))

  categories.sort((a, b) => b.value - a.value)

  return {
    totalItems,
    activeItems,
    outOfStock,
    lowStock,
    totalStockValue: Math.round(totalStockValue * 100) / 100,
    categories,
  }
}

// ---------------------------------------------------------------------------
// computeOverviewMetrics
// ---------------------------------------------------------------------------

export async function computeOverviewMetrics(
  branchId?: string
): Promise<OverviewMetrics> {
  const now = new Date()
  const todayStart = startOfDay(now)
  const todayEnd = endOfDay(now)
  const weekStart = startOfWeek(now, { weekStartsOn: 1 })
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 })
  const monthStart = startOfMonth(now)
  const monthEnd = endOfMonth(now)
  const lastMonthStart = startOfMonth(subMonths(now, 1))
  const lastMonthEnd = endOfMonth(subMonths(now, 1))

  const branchWhere = buildBranchWhere(branchId)
  const branchWhereAtt = branchId ? { branchId } : {}

  // --- Sales ---
  const [todaySales, weekSales, monthSales, lastMonthSales] = await Promise.all([
    prisma.saleRecord.aggregate({
      where: { date: { gte: todayStart, lte: todayEnd }, ...branchWhere },
      _sum: { totalAmount: true },
    }),
    prisma.saleRecord.aggregate({
      where: { date: { gte: weekStart, lte: weekEnd }, ...branchWhere },
      _sum: { totalAmount: true },
    }),
    prisma.saleRecord.aggregate({
      where: { date: { gte: monthStart, lte: monthEnd }, ...branchWhere },
      _sum: { totalAmount: true },
    }),
    prisma.saleRecord.aggregate({
      where: { date: { gte: lastMonthStart, lte: lastMonthEnd }, ...branchWhere },
      _sum: { totalAmount: true },
    }),
  ])

  const currentMonthRevenue = toNumber(monthSales._sum.totalAmount)
  const lastMonthRevenue = toNumber(lastMonthSales._sum.totalAmount)

  // --- Attendance ---
  const [todayAttendance, weekAttendance] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { date: { gte: todayStart, lte: todayEnd }, ...branchWhereAtt },
      select: { status: true },
    }),
    prisma.attendanceRecord.findMany({
      where: { date: { gte: weekStart, lte: weekEnd }, ...branchWhereAtt },
      select: { status: true, date: true },
    }),
  ])

  const todayTotal = todayAttendance.length
  const todayPresent = todayAttendance.filter(
    (a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "HALF_DAY"
  ).length
  const todayRate = Math.round(safeDivide(todayPresent, todayTotal) * 10000) / 100

  // Compute weekly average by day
  const weekDays = new Map<string, { total: number; present: number }>()
  for (const rec of weekAttendance) {
    const key = format(rec.date, "yyyy-MM-dd")
    const day = weekDays.get(key) ?? { total: 0, present: 0 }
    day.total += 1
    if (rec.status === "PRESENT" || rec.status === "LATE" || rec.status === "HALF_DAY") {
      day.present += 1
    }
    weekDays.set(key, day)
  }
  const dayRates = Array.from(weekDays.values()).map((d) =>
    safeDivide(d.present, d.total) * 100
  )
  const weekAvg =
    dayRates.length > 0
      ? Math.round((dayRates.reduce((a, b) => a + b, 0) / dayRates.length) * 100) / 100
      : 0

  // --- Inventory ---
  const inventoryHealth = await computeInventoryHealth(branchId)
  const healthScore =
    inventoryHealth.totalItems > 0
      ? Math.round(
          safeDivide(
            inventoryHealth.activeItems - inventoryHealth.outOfStock - inventoryHealth.lowStock,
            inventoryHealth.activeItems
          ) * 10000
        ) / 100
      : 100

  // --- Payroll ---
  const [lastPaidPeriod, pendingPeriods] = await Promise.all([
    prisma.payrollPeriod.findFirst({
      where: { status: { in: ["APPROVED", "PAID"] }, ...(branchId ? { branchId } : {}) },
      orderBy: { endDate: "desc" },
      include: { records: { select: { netPay: true } } },
    }),
    prisma.payrollPeriod.count({
      where: { status: { in: ["DRAFT", "PROCESSING"] }, ...(branchId ? { branchId } : {}) },
    }),
  ])

  const lastPeriodTotal = lastPaidPeriod
    ? lastPaidPeriod.records.reduce((sum, r) => sum + toNumber(r.netPay), 0)
    : 0

  // --- Employees ---
  const employees = await prisma.employee.findMany({
    where: { employmentStatus: "ACTIVE", ...(branchId ? { branchId } : {}) },
    select: { department: true },
  })

  const deptMap = new Map<string, number>()
  for (const emp of employees) {
    deptMap.set(emp.department, (deptMap.get(emp.department) ?? 0) + 1)
  }
  const departmentBreakdown = Array.from(deptMap.entries())
    .map(([department, count]) => ({ department, count }))
    .sort((a, b) => b.count - a.count)

  return {
    sales: {
      today: toNumber(todaySales._sum.totalAmount),
      thisWeek: toNumber(weekSales._sum.totalAmount),
      thisMonth: currentMonthRevenue,
      trend: Math.round(percentChange(currentMonthRevenue, lastMonthRevenue) * 100) / 100,
    },
    attendance: {
      todayRate,
      weekAvg,
    },
    inventory: {
      healthScore: Math.max(0, healthScore),
      alerts: inventoryHealth.outOfStock + inventoryHealth.lowStock,
    },
    payroll: {
      lastPeriodTotal: Math.round(lastPeriodTotal * 100) / 100,
      pendingCount: pendingPeriods,
    },
    employees: {
      activeCount: employees.length,
      departmentBreakdown,
    },
  }
}

// ---------------------------------------------------------------------------
// computePeriodComparison
// ---------------------------------------------------------------------------

export async function computePeriodComparison(
  module: string,
  currentStart: Date,
  currentEnd: Date,
  previousStart: Date,
  previousEnd: Date,
  branchId?: string
): Promise<PeriodComparisonResult> {
  let currentMetrics: Record<string, number> = {}
  let previousMetrics: Record<string, number> = {}

  switch (module) {
    case "sales": {
      const [cur, prev] = await Promise.all([
        computeSalesPeriodMetrics(currentStart, currentEnd, branchId),
        computeSalesPeriodMetrics(previousStart, previousEnd, branchId),
      ])
      currentMetrics = cur
      previousMetrics = prev
      break
    }
    case "attendance": {
      const [cur, prev] = await Promise.all([
        computeAttendancePeriodMetrics(currentStart, currentEnd, branchId),
        computeAttendancePeriodMetrics(previousStart, previousEnd, branchId),
      ])
      currentMetrics = cur
      previousMetrics = prev
      break
    }
    case "payroll": {
      const [cur, prev] = await Promise.all([
        computePayrollPeriodMetrics(currentStart, currentEnd, branchId),
        computePayrollPeriodMetrics(previousStart, previousEnd, branchId),
      ])
      currentMetrics = cur
      previousMetrics = prev
      break
    }
    case "inventory": {
      // Inventory is snapshot-based, current state only — return the same for both
      const health = await computeInventoryHealth(branchId)
      currentMetrics = {
        totalItems: health.totalItems,
        activeItems: health.activeItems,
        outOfStock: health.outOfStock,
        lowStock: health.lowStock,
        totalStockValue: health.totalStockValue,
      }
      // Try to find a snapshot for the previous period
      const prevSnapshot = await prisma.analyticsSnapshot.findFirst({
        where: {
          module: "inventory",
          periodDate: { gte: previousStart, lte: previousEnd },
          ...(branchId ? { branchId } : {}),
        },
        orderBy: { periodDate: "desc" },
      })
      if (prevSnapshot && typeof prevSnapshot.metrics === "object" && prevSnapshot.metrics !== null) {
        const m = prevSnapshot.metrics as Record<string, unknown>
        previousMetrics = {
          totalItems: Number(m.totalItems ?? 0),
          activeItems: Number(m.activeItems ?? 0),
          outOfStock: Number(m.outOfStock ?? 0),
          lowStock: Number(m.lowStock ?? 0),
          totalStockValue: Number(m.totalStockValue ?? 0),
        }
      } else {
        previousMetrics = { ...currentMetrics }
      }
      break
    }
    default:
      break
  }

  // Build changes array
  const allFields = new Set([...Object.keys(currentMetrics), ...Object.keys(previousMetrics)])
  const changes = Array.from(allFields).map((field) => {
    const currentValue = currentMetrics[field] ?? 0
    const previousValue = previousMetrics[field] ?? 0
    return {
      field,
      currentValue,
      previousValue,
      changePercent: Math.round(percentChange(currentValue, previousValue) * 100) / 100,
    }
  })

  return { current: currentMetrics, previous: previousMetrics, changes }
}

// --- Period metrics helpers ---

async function computeSalesPeriodMetrics(
  start: Date,
  end: Date,
  branchId?: string
): Promise<Record<string, number>> {
  const branchWhere = buildBranchWhere(branchId)
  const sales = await prisma.saleRecord.findMany({
    where: { date: { gte: start, lte: end }, ...branchWhere },
    select: { totalAmount: true, quantity: true },
  })

  const totalRevenue = sales.reduce((sum, s) => sum + toNumber(s.totalAmount), 0)
  const totalOrders = sales.length
  const totalQuantity = sales.reduce((sum, s) => sum + s.quantity, 0)
  const avgOrderValue = safeDivide(totalRevenue, totalOrders)

  return {
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalOrders,
    totalQuantity,
    avgOrderValue: Math.round(avgOrderValue * 100) / 100,
  }
}

async function computeAttendancePeriodMetrics(
  start: Date,
  end: Date,
  branchId?: string
): Promise<Record<string, number>> {
  const branchWhere = branchId ? { branchId } : {}
  const records = await prisma.attendanceRecord.findMany({
    where: { date: { gte: start, lte: end }, ...branchWhere },
    select: { status: true },
  })

  const total = records.length
  const present = records.filter(
    (r) => r.status === "PRESENT" || r.status === "HALF_DAY"
  ).length
  const absent = records.filter((r) => r.status === "ABSENT").length
  const late = records.filter((r) => r.status === "LATE").length
  const onLeave = records.filter((r) => r.status === "ON_LEAVE").length
  const attendanceRate = Math.round(safeDivide(present + late, total) * 10000) / 100

  return { total, present, absent, late, onLeave, attendanceRate }
}

async function computePayrollPeriodMetrics(
  start: Date,
  end: Date,
  branchId?: string
): Promise<Record<string, number>> {
  const summary = await computePayrollSummary(start, end, branchId)
  return {
    totalGross: summary.totalGross,
    totalNet: summary.totalNet,
    totalDeductions: summary.totalDeductions,
    employeeCount: summary.employeeCount,
    avgNetPay: summary.avgNetPay,
    periodCount: summary.periods.length,
  }
}
