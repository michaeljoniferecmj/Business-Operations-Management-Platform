import { prisma } from "@/lib/db"
import { Role } from "@prisma/client"
import { hasPermission } from "@/lib/permissions"

interface AiContextParams {
  message: string
  userId: string
  role: Role
  employeeId: string | null
}

interface IntentMatch {
  intent: string
  keywords: string[]
}

const INTENT_MAP: IntentMatch[] = [
  {
    intent: "employee_summary",
    keywords: ["employee", "employees", "team size", "team count", "headcount", "staff", "how many people", "workforce"],
  },
  {
    intent: "attendance_overview",
    keywords: ["attendance", "absent", "late", "present", "time in", "time out", "who came", "who was absent", "on leave"],
  },
  {
    intent: "payroll_status",
    keywords: ["payroll", "salary", "salaries", "compensation", "pay period", "net pay", "gross pay", "wage", "wages"],
  },
  {
    intent: "inventory_alerts",
    keywords: ["inventory", "stock", "low stock", "reorder", "out of stock", "items", "warehouse", "supplies"],
  },
  {
    intent: "sales_summary",
    keywords: ["sales", "revenue", "top seller", "top sellers", "income", "sold", "selling", "best selling"],
  },
  {
    intent: "cash_advance_status",
    keywords: ["cash advance", "cash advances", "advance", "advances", "loan", "loans"],
  },
  {
    intent: "kpi_overview",
    keywords: ["kpi", "performance", "target", "targets", "achievement", "metric", "metrics", "goals"],
  },
]

function detectIntent(message: string): string {
  const lower = message.toLowerCase()

  for (const { intent, keywords } of INTENT_MAP) {
    for (const keyword of keywords) {
      if (lower.includes(keyword)) {
        return intent
      }
    }
  }

  return "general_help"
}

export async function buildAiResponse(params: AiContextParams): Promise<string> {
  const { message, role, employeeId } = params
  const intent = detectIntent(message)

  try {
    switch (intent) {
      case "employee_summary":
        return await handleEmployeeSummary(role, employeeId)
      case "attendance_overview":
        return await handleAttendanceOverview(role, employeeId)
      case "payroll_status":
        return await handlePayrollStatus(role, employeeId)
      case "inventory_alerts":
        return await handleInventoryAlerts(role)
      case "sales_summary":
        return await handleSalesSummary(role, employeeId)
      case "cash_advance_status":
        return await handleCashAdvanceStatus(role, employeeId)
      case "kpi_overview":
        return await handleKpiOverview(role, employeeId)
      default:
        return handleGeneralHelp(role)
    }
  } catch (error) {
    console.error("[AI Context Builder] Error generating response:", error)
    return "I encountered an issue while retrieving data. Please try again in a moment. If the problem persists, contact your system administrator."
  }
}

// ─── Employee Summary ────────────────────────────────────

async function handleEmployeeSummary(role: Role, employeeId: string | null): Promise<string> {
  if (!hasPermission(role, "employees:view")) {
    return "You don't have permission to view employee data. Please contact your administrator if you need access."
  }

  const [total, byStatus, byDepartment, byType] = await Promise.all([
    prisma.employee.count(),
    prisma.employee.groupBy({
      by: ["employmentStatus"],
      _count: { id: true },
    }),
    prisma.employee.groupBy({
      by: ["department"],
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
    }),
    prisma.employee.groupBy({
      by: ["employmentType"],
      _count: { id: true },
    }),
  ])

  if (total === 0) {
    return "There are currently no employee records in the system. You can add employees through the Employee Records module to get started."
  }

  const statusLines = byStatus
    .map((s) => `  - ${formatEnum(s.employmentStatus)}: ${s._count.id}`)
    .join("\n")

  const deptLines = byDepartment
    .slice(0, 8)
    .map((d) => `  - ${d.department}: ${d._count.id}`)
    .join("\n")

  const typeLines = byType
    .map((t) => `  - ${formatEnum(t.employmentType)}: ${t._count.id}`)
    .join("\n")

  const activeCount = byStatus.find((s) => s.employmentStatus === "ACTIVE")?._count.id || 0

  let response = `Employee Overview\n\n`
  response += `Total employees: ${total}\n`
  response += `Active employees: ${activeCount}\n\n`
  response += `By Status:\n${statusLines}\n\n`
  response += `By Department:\n${deptLines}\n\n`
  response += `By Employment Type:\n${typeLines}\n\n`

  response += `Next Steps:\n`
  response += `  - Review individual employee records for detailed information\n`
  if (activeCount < total) {
    response += `  - ${total - activeCount} employee(s) are not currently active — consider reviewing their status\n`
  }

  return response
}

// ─── Attendance Overview ─────────────────────────────────

async function handleAttendanceOverview(role: Role, employeeId: string | null): Promise<string> {
  if (!hasPermission(role, "attendance:view")) {
    return "You don't have permission to view attendance data. Please contact your administrator if you need access."
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const isEmployeeOnly = role === "EMPLOYEE" && employeeId
  const whereBase = isEmployeeOnly ? { employeeId } : {}

  // Today's attendance
  const todayRecords = await prisma.attendanceRecord.groupBy({
    by: ["status"],
    where: {
      ...whereBase,
      date: today,
    },
    _count: { id: true },
  })

  // This week (last 7 days)
  const weekStart = new Date(today)
  weekStart.setDate(weekStart.getDate() - 6)

  const weekRecords = await prisma.attendanceRecord.groupBy({
    by: ["status"],
    where: {
      ...whereBase,
      date: { gte: weekStart, lte: today },
    },
    _count: { id: true },
  })

  const totalActiveEmployees = isEmployeeOnly
    ? 1
    : await prisma.employee.count({ where: { employmentStatus: "ACTIVE" } })

  if (todayRecords.length === 0 && weekRecords.length === 0) {
    return isEmployeeOnly
      ? "No attendance records found for you recently. Your attendance may not have been logged yet today."
      : `No attendance records found for today or the past week. There are ${totalActiveEmployees} active employee(s) in the system. Attendance may not have been logged yet.`
  }

  let response = isEmployeeOnly
    ? "Your Attendance Overview\n\n"
    : "Attendance Overview\n\n"

  // Today
  const todayTotal = todayRecords.reduce((sum, r) => sum + r._count.id, 0)
  const todayStatusLines = todayRecords
    .map((r) => `  - ${formatEnum(r.status)}: ${r._count.id}`)
    .join("\n")

  response += `Today (${formatDate(today)}):\n`
  response += `  Records logged: ${todayTotal}`
  if (!isEmployeeOnly) {
    response += ` out of ${totalActiveEmployees} active employees`
  }
  response += `\n`
  if (todayStatusLines) {
    response += `${todayStatusLines}\n`
  }
  response += `\n`

  // This week
  const weekTotal = weekRecords.reduce((sum, r) => sum + r._count.id, 0)
  const weekStatusLines = weekRecords
    .map((r) => `  - ${formatEnum(r.status)}: ${r._count.id}`)
    .join("\n")

  response += `This Week (past 7 days):\n`
  response += `  Total records: ${weekTotal}\n`
  if (weekStatusLines) {
    response += `${weekStatusLines}\n`
  }
  response += `\n`

  // Late employees today
  const lateToday = todayRecords.find((r) => r.status === "LATE")
  const absentToday = todayRecords.find((r) => r.status === "ABSENT")
  const notLoggedToday = totalActiveEmployees - todayTotal

  response += `Key Points:\n`
  if (lateToday) {
    response += `  - ${lateToday._count.id} employee(s) arrived late today\n`
  }
  if (absentToday) {
    response += `  - ${absentToday._count.id} employee(s) marked absent today\n`
  }
  if (!isEmployeeOnly && notLoggedToday > 0) {
    response += `  - ${notLoggedToday} employee(s) have not logged attendance yet today\n`
  }
  if (!lateToday && !absentToday && notLoggedToday <= 0) {
    response += `  - All employees are present and on time today\n`
  }

  return response
}

// ─── Payroll Status ──────────────────────────────────────

async function handlePayrollStatus(role: Role, employeeId: string | null): Promise<string> {
  if (!hasPermission(role, "payroll:view")) {
    return "You don't have permission to view payroll data. Please contact your administrator if you need access."
  }

  const recentPeriods = await prisma.payrollPeriod.findMany({
    orderBy: { createdAt: "desc" },
    take: 5,
    include: {
      _count: { select: { records: true } },
      records: {
        select: {
          grossPay: true,
          netPay: true,
        },
      },
    },
  })

  if (recentPeriods.length === 0) {
    return "No payroll periods have been created yet. You can create a new payroll period through the Payroll module to get started."
  }

  let response = "Payroll Status\n\n"

  for (const period of recentPeriods) {
    const totalGross = period.records.reduce((sum, r) => sum + Number(r.grossPay), 0)
    const totalNet = period.records.reduce((sum, r) => sum + Number(r.netPay), 0)

    response += `${period.name}\n`
    response += `  Status: ${formatEnum(period.status)}\n`
    response += `  Period: ${formatDate(period.startDate)} to ${formatDate(period.endDate)}\n`
    response += `  Employees: ${period._count.records}\n`
    response += `  Total Gross Pay: ${formatCurrency(totalGross)}\n`
    response += `  Total Net Pay: ${formatCurrency(totalNet)}\n\n`
  }

  const draftCount = recentPeriods.filter((p) => p.status === "DRAFT").length
  const processingCount = recentPeriods.filter((p) => p.status === "PROCESSING").length

  response += `Summary:\n`
  if (draftCount > 0) {
    response += `  - ${draftCount} period(s) in draft status — these need to be processed\n`
  }
  if (processingCount > 0) {
    response += `  - ${processingCount} period(s) currently processing — awaiting approval\n`
  }
  if (draftCount === 0 && processingCount === 0) {
    response += `  - All recent payroll periods are approved or paid\n`
  }

  return response
}

// ─── Inventory Alerts ────────────────────────────────────

async function handleInventoryAlerts(role: Role): Promise<string> {
  if (!hasPermission(role, "inventory:view")) {
    return "You don't have permission to view inventory data. Please contact your administrator if you need access."
  }

  const [totalItems, activeItems, outOfStockItems] = await Promise.all([
    prisma.inventoryItem.count(),
    prisma.inventoryItem.count({ where: { isActive: true } }),
    prisma.inventoryItem.findMany({
      where: {
        isActive: true,
        currentStock: { lte: 0 },
      },
      orderBy: { name: "asc" },
      take: 15,
    }),
  ])

  // Use raw query for low stock since Prisma doesn't support field-to-field comparison
  const lowStockRaw = await prisma.$queryRawUnsafe<Array<{ id: string; name: string; itemCode: string; currentStock: number; reorderThreshold: number; category: string }>>(
    `SELECT id, name, "itemCode", "currentStock", "reorderThreshold", category FROM "InventoryItem" WHERE "isActive" = true AND "currentStock" > 0 AND "currentStock" <= "reorderThreshold" ORDER BY "currentStock" ASC LIMIT 15`
  )

  if (totalItems === 0) {
    return "No inventory items have been added yet. You can add items through the Inventory module to start tracking stock levels."
  }

  let response = "Inventory Overview\n\n"
  response += `Total items: ${totalItems}\n`
  response += `Active items: ${activeItems}\n`
  response += `Out of stock: ${outOfStockItems.length}\n`
  response += `Low stock (at or below reorder threshold): ${lowStockRaw.length}\n\n`

  if (outOfStockItems.length > 0) {
    response += `Out of Stock Items:\n`
    for (const item of outOfStockItems) {
      response += `  - ${item.name} (${item.itemCode}) — Category: ${item.category}\n`
    }
    response += `\n`
  }

  if (lowStockRaw.length > 0) {
    response += `Low Stock Items (need reorder):\n`
    for (const item of lowStockRaw) {
      response += `  - ${item.name} (${item.itemCode}) — Stock: ${item.currentStock}, Reorder at: ${item.reorderThreshold}\n`
    }
    response += `\n`
  }

  response += `Next Steps:\n`
  if (outOfStockItems.length > 0) {
    response += `  - ${outOfStockItems.length} item(s) are out of stock and need immediate restocking\n`
  }
  if (lowStockRaw.length > 0) {
    response += `  - ${lowStockRaw.length} item(s) are running low and should be reordered soon\n`
  }
  if (outOfStockItems.length === 0 && lowStockRaw.length === 0) {
    response += `  - All inventory levels are healthy. No immediate action needed.\n`
  }

  return response
}

// ─── Sales Summary ───────────────────────────────────────

async function handleSalesSummary(role: Role, employeeId: string | null): Promise<string> {
  if (!hasPermission(role, "sales:view")) {
    return "You don't have permission to view sales data. Please contact your administrator if you need access."
  }

  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0)

  const isEmployeeOnly = role === "EMPLOYEE" && employeeId
  const whereBase = isEmployeeOnly ? { employeeId } : {}

  const [thisMonthSales, lastMonthSales, topProducts, topSellers] = await Promise.all([
    prisma.saleRecord.aggregate({
      where: {
        ...whereBase,
        date: { gte: startOfMonth },
      },
      _sum: { totalAmount: true, quantity: true },
      _count: { id: true },
    }),
    prisma.saleRecord.aggregate({
      where: {
        ...whereBase,
        date: { gte: startOfLastMonth, lte: endOfLastMonth },
      },
      _sum: { totalAmount: true, quantity: true },
      _count: { id: true },
    }),
    prisma.saleRecord.groupBy({
      by: ["productName"],
      where: {
        ...whereBase,
        date: { gte: startOfMonth },
      },
      _sum: { totalAmount: true, quantity: true },
      orderBy: { _sum: { totalAmount: "desc" } },
      take: 5,
    }),
    isEmployeeOnly
      ? Promise.resolve([])
      : prisma.saleRecord.groupBy({
          by: ["employeeId"],
          where: { date: { gte: startOfMonth } },
          _sum: { totalAmount: true },
          _count: { id: true },
          orderBy: { _sum: { totalAmount: "desc" } },
          take: 5,
        }),
  ])

  const thisMonthTotal = Number(thisMonthSales._sum.totalAmount || 0)
  const lastMonthTotal = Number(lastMonthSales._sum.totalAmount || 0)

  if (thisMonthSales._count.id === 0 && lastMonthSales._count.id === 0) {
    return isEmployeeOnly
      ? "No sales records found for you this month or last month."
      : "No sales records found for this month or last month. Sales can be recorded through the Sales module."
  }

  let response = isEmployeeOnly ? "Your Sales Summary\n\n" : "Sales Summary\n\n"

  // This month
  const monthName = now.toLocaleString("en-US", { month: "long", year: "numeric" })
  response += `This Month (${monthName}):\n`
  response += `  Total Revenue: ${formatCurrency(thisMonthTotal)}\n`
  response += `  Total Transactions: ${thisMonthSales._count.id}\n`
  response += `  Total Units Sold: ${Number(thisMonthSales._sum.quantity || 0)}\n\n`

  // Last month comparison
  if (lastMonthTotal > 0) {
    const change = thisMonthTotal - lastMonthTotal
    const changePercent = ((change / lastMonthTotal) * 100).toFixed(1)
    const direction = change >= 0 ? "up" : "down"
    response += `Compared to Last Month:\n`
    response += `  Last month revenue: ${formatCurrency(lastMonthTotal)}\n`
    response += `  Change: ${formatCurrency(Math.abs(change))} ${direction} (${Math.abs(Number(changePercent))}%)\n\n`
  }

  // Top products
  if (topProducts.length > 0) {
    response += `Top Products This Month:\n`
    for (let i = 0; i < topProducts.length; i++) {
      const p = topProducts[i]
      response += `  ${i + 1}. ${p.productName} — ${formatCurrency(Number(p._sum.totalAmount || 0))} (${Number(p._sum.quantity || 0)} units)\n`
    }
    response += `\n`
  }

  // Top sellers (only for managers/admins)
  if (!isEmployeeOnly && topSellers.length > 0) {
    const employeeIds = topSellers.map((s) => s.employeeId)
    const employees = await prisma.employee.findMany({
      where: { id: { in: employeeIds } },
      select: { id: true, firstName: true, lastName: true },
    })
    const empMap = new Map(employees.map((e) => [e.id, `${e.firstName} ${e.lastName}`]))

    response += `Top Sellers This Month:\n`
    for (let i = 0; i < topSellers.length; i++) {
      const s = topSellers[i]
      const name = empMap.get(s.employeeId) || "Unknown"
      response += `  ${i + 1}. ${name} — ${formatCurrency(Number(s._sum.totalAmount || 0))} (${s._count.id} transactions)\n`
    }
    response += `\n`
  }

  return response
}

// ─── Cash Advance Status ─────────────────────────────────

async function handleCashAdvanceStatus(role: Role, employeeId: string | null): Promise<string> {
  if (!hasPermission(role, "cash-advances:view")) {
    return "You don't have permission to view cash advance data. Please contact your administrator if you need access."
  }

  const isEmployeeOnly = role === "EMPLOYEE" && employeeId
  const whereBase = isEmployeeOnly ? { employeeId } : {}

  const [byStatus, totalOutstanding] = await Promise.all([
    prisma.cashAdvance.groupBy({
      by: ["status"],
      where: whereBase,
      _count: { id: true },
      _sum: { requestedAmount: true, remainingBalance: true },
    }),
    prisma.cashAdvance.aggregate({
      where: {
        ...whereBase,
        status: { in: ["PARTIALLY_PAID", "APPROVED"] },
      },
      _sum: { remainingBalance: true },
    }),
  ])

  if (byStatus.length === 0) {
    return isEmployeeOnly
      ? "You have no cash advance records."
      : "No cash advance records found in the system."
  }

  const totalRecords = byStatus.reduce((sum, s) => sum + s._count.id, 0)
  const pendingCount = byStatus.find((s) => s.status === "PENDING")?._count.id || 0
  const pendingAmount = Number(byStatus.find((s) => s.status === "PENDING")?._sum.requestedAmount || 0)
  const approvedCount = byStatus.find((s) => s.status === "APPROVED")?._count.id || 0
  const outstanding = Number(totalOutstanding._sum.remainingBalance || 0)

  let response = isEmployeeOnly
    ? "Your Cash Advance Status\n\n"
    : "Cash Advance Overview\n\n"

  response += `Total records: ${totalRecords}\n\n`
  response += `By Status:\n`
  for (const s of byStatus) {
    const amount = Number(s._sum.requestedAmount || 0)
    response += `  - ${formatEnum(s.status)}: ${s._count.id} (${formatCurrency(amount)} requested)\n`
  }
  response += `\n`

  response += `Outstanding Balance: ${formatCurrency(outstanding)}\n\n`

  response += `Key Points:\n`
  if (pendingCount > 0) {
    response += `  - ${pendingCount} cash advance(s) pending approval totaling ${formatCurrency(pendingAmount)}\n`
  }
  if (approvedCount > 0) {
    response += `  - ${approvedCount} cash advance(s) approved but not yet disbursed\n`
  }
  if (outstanding > 0) {
    response += `  - Total outstanding balance to be collected: ${formatCurrency(outstanding)}\n`
  }
  if (pendingCount === 0 && approvedCount === 0 && outstanding === 0) {
    response += `  - No pending actions on cash advances\n`
  }

  return response
}

// ─── KPI Overview ────────────────────────────────────────

async function handleKpiOverview(role: Role, employeeId: string | null): Promise<string> {
  if (!hasPermission(role, "kpi:view")) {
    return "You don't have permission to view KPI data. Please contact your administrator if you need access."
  }

  const isEmployeeOnly = role === "EMPLOYEE" && employeeId
  const whereBase = isEmployeeOnly ? { employeeId } : {}

  const [definitions, recentRecords] = await Promise.all([
    prisma.kpiDefinition.findMany({
      where: { isActive: true },
      select: { id: true, name: true, unit: true, targetType: true },
    }),
    prisma.kpiRecord.findMany({
      where: whereBase,
      orderBy: { periodEnd: "desc" },
      take: 50,
      include: {
        definition: { select: { name: true, unit: true, targetType: true } },
        employee: { select: { firstName: true, lastName: true } },
      },
    }),
  ])

  if (definitions.length === 0) {
    return "No KPI definitions have been set up yet. KPI metrics can be configured through the KPI module."
  }

  if (recentRecords.length === 0) {
    return `There are ${definitions.length} active KPI definition(s), but no performance records have been recorded yet. KPI records can be submitted through the KPI module.`
  }

  let response = isEmployeeOnly
    ? "Your KPI Performance\n\n"
    : "KPI Overview\n\n"

  response += `Active KPI Metrics: ${definitions.length}\n`
  response += `Recent Records: ${recentRecords.length}\n\n`

  // Group by definition and compute achievement
  const byDefinition = new Map<string, { name: string; unit: string; records: typeof recentRecords }>()
  for (const record of recentRecords) {
    const key = record.definition.name
    if (!byDefinition.has(key)) {
      byDefinition.set(key, { name: key, unit: record.definition.unit, records: [] })
    }
    byDefinition.get(key)!.records.push(record)
  }

  response += `Performance by Metric:\n`
  for (const [, group] of byDefinition) {
    const achievementRates = group.records.map((r) => {
      const target = Number(r.targetValue)
      const actual = Number(r.actualValue)
      return target > 0 ? (actual / target) * 100 : 0
    })
    const avgAchievement = achievementRates.length > 0
      ? achievementRates.reduce((a, b) => a + b, 0) / achievementRates.length
      : 0

    const status = avgAchievement >= 100 ? "On Target" : avgAchievement >= 80 ? "Close" : "Below Target"
    response += `  - ${group.name} (${group.unit}): Avg achievement ${avgAchievement.toFixed(1)}% — ${status}\n`
  }
  response += `\n`

  const overallAchievement = recentRecords.reduce((sum, r) => {
    const target = Number(r.targetValue)
    const actual = Number(r.actualValue)
    return sum + (target > 0 ? (actual / target) * 100 : 0)
  }, 0) / recentRecords.length

  response += `Overall Achievement Rate: ${overallAchievement.toFixed(1)}%\n\n`

  const belowTarget = Array.from(byDefinition.values()).filter((g) => {
    const avg = g.records.reduce((sum, r) => {
      const target = Number(r.targetValue)
      const actual = Number(r.actualValue)
      return sum + (target > 0 ? (actual / target) * 100 : 0)
    }, 0) / g.records.length
    return avg < 80
  })

  response += `Next Steps:\n`
  if (belowTarget.length > 0) {
    response += `  - ${belowTarget.length} metric(s) are below 80% achievement and need attention: ${belowTarget.map((b) => b.name).join(", ")}\n`
  }
  if (overallAchievement >= 100) {
    response += `  - Great performance! All metrics are on or above target on average.\n`
  }

  return response
}

// ─── General Help ────────────────────────────────────────

function handleGeneralHelp(role: Role): string {
  let response = "Hello! I'm your business operations assistant. I can help you with insights based on your actual system data.\n\n"
  response += "Here's what you can ask me about:\n\n"

  if (hasPermission(role, "employees:view")) {
    response += "  - Employee overview — team size, department breakdown, status summary\n"
  }
  if (hasPermission(role, "attendance:view")) {
    response += "  - Attendance — today's attendance, late arrivals, absences\n"
  }
  if (hasPermission(role, "payroll:view")) {
    response += "  - Payroll status — recent payroll periods, totals, pending actions\n"
  }
  if (hasPermission(role, "inventory:view")) {
    response += "  - Inventory alerts — low stock items, out of stock, reorder needs\n"
  }
  if (hasPermission(role, "sales:view")) {
    response += "  - Sales summary — monthly revenue, top products, top sellers\n"
  }
  if (hasPermission(role, "cash-advances:view")) {
    response += "  - Cash advances — pending requests, outstanding balances\n"
  }
  if (hasPermission(role, "kpi:view")) {
    response += "  - KPI performance — achievement rates, metrics needing attention\n"
  }

  response += "\nJust ask a question in plain language and I'll pull the relevant data for you. "
  response += "All responses are based on real system data — I never invent or estimate figures."

  return response
}

// ─── Helpers ─────────────────────────────────────────────

function formatEnum(value: string): string {
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount)
}
