import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, getBranchFilter } from "@/lib/api-utils"

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("dashboard:view")
    const branchFilter = getBranchFilter(session)
    const employeeBranchFilter = branchFilter.branchId ? { employee: { branchId: branchFilter.branchId } } : {}

    const now = new Date()

    // Date ranges
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)

    const dayOfWeek = now.getDay()
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset)
    const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7)

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1)

    // Documents expiring within 30 days
    const thirtyDaysFromNow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30)

    // Run all queries in parallel
    const [
      salesToday,
      salesWeek,
      salesMonth,
      activeEmployees,
      attendanceToday,
      lowStockItems,
      absentToday,
      expiringDocuments,
      recentActivity,
      pendingPayrollCount,
      outstandingCashAdvances,
      pendingCashAdvanceCount,
      kpiRecords,
    ] = await Promise.all([
      // Sales metrics - today
      prisma.saleRecord.aggregate({
        _sum: { totalAmount: true },
        where: { date: { gte: todayStart, lt: todayEnd }, ...branchFilter },
      }),

      // Sales metrics - this week
      prisma.saleRecord.aggregate({
        _sum: { totalAmount: true },
        where: { date: { gte: weekStart, lt: weekEnd }, ...branchFilter },
      }),

      // Sales metrics - this month
      prisma.saleRecord.aggregate({
        _sum: { totalAmount: true },
        where: { date: { gte: monthStart, lt: monthEnd }, ...branchFilter },
      }),

      // Active employees count
      prisma.employee.count({
        where: { employmentStatus: "ACTIVE", ...branchFilter },
      }),

      // Attendance today - group by status
      prisma.attendanceRecord.groupBy({
        by: ["status"],
        _count: { id: true },
        where: {
          date: { gte: todayStart, lt: todayEnd },
          ...branchFilter,
        },
      }),

      // Low stock: fetch all active items and filter in application code
      // because Prisma doesn't support column-to-column comparison
      prisma.inventoryItem.findMany({
        where: { isActive: true, ...branchFilter },
        select: { id: true, name: true, currentStock: true, reorderThreshold: true },
      }),

      // Absent employees today (for alerts)
      prisma.attendanceRecord.findMany({
        where: {
          date: { gte: todayStart, lt: todayEnd },
          status: "ABSENT",
          ...branchFilter,
        },
        include: {
          employee: { select: { firstName: true, lastName: true } },
        },
      }),

      // Expiring documents within 30 days
      prisma.document.findMany({
        where: {
          expiryDate: {
            gte: todayStart,
            lte: thirtyDaysFromNow,
          },
          ...employeeBranchFilter,
        },
        include: {
          employee: { select: { firstName: true, lastName: true } },
        },
        orderBy: { expiryDate: "asc" },
      }),

      // Recent activity: last 10 audit logs
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          user: { select: { name: true } },
        },
      }),

      // Phase 2: Pending payroll periods
      prisma.payrollPeriod.count({
        where: { status: { in: ["DRAFT", "PROCESSING"] }, ...branchFilter },
      }),

      // Phase 2: Outstanding cash advance balance
      prisma.cashAdvance.aggregate({
        _sum: { remainingBalance: true },
        where: { status: { in: ["PARTIALLY_PAID", "APPROVED"] }, ...employeeBranchFilter },
      }),

      // Phase 2: Pending cash advances needing approval
      prisma.cashAdvance.count({
        where: { status: "PENDING", ...employeeBranchFilter },
      }),

      // Phase 2: KPI avg achievement (latest month records)
      prisma.kpiRecord.findMany({
        where: {
          periodType: "MONTHLY",
          ...employeeBranchFilter,
        },
        select: { targetValue: true, actualValue: true },
        orderBy: { periodStart: "desc" },
        take: 100,
      }),
    ])

    // Process attendance today counts
    const attendanceCounts = {
      present: 0,
      absent: 0,
      late: 0,
      total: 0,
    }

    for (const group of attendanceToday) {
      const count = group._count.id
      attendanceCounts.total += count
      switch (group.status) {
        case "PRESENT":
          attendanceCounts.present += count
          break
        case "ABSENT":
          attendanceCounts.absent += count
          break
        case "LATE":
          attendanceCounts.late += count
          break
        case "HALF_DAY":
          attendanceCounts.present += count
          break
        case "ON_LEAVE":
          attendanceCounts.absent += count
          break
      }
    }

    // Process low stock items
    const lowStockFiltered = lowStockItems.filter(
      (item) => item.currentStock <= item.reorderThreshold
    )

    // Compute KPI avg achievement
    let kpiAvgAchievement = 0
    if (kpiRecords.length > 0) {
      const total = kpiRecords.reduce((sum, r) => {
        const target = Number(r.targetValue)
        const actual = Number(r.actualValue)
        return sum + (target > 0 ? (actual / target) * 100 : 0)
      }, 0)
      kpiAvgAchievement = Math.round(total / kpiRecords.length)
    }

    return jsonResponse({
      salesMetrics: {
        today: Number(salesToday._sum.totalAmount || 0),
        week: Number(salesWeek._sum.totalAmount || 0),
        month: Number(salesMonth._sum.totalAmount || 0),
      },
      activeEmployees,
      attendanceToday: attendanceCounts,
      lowStockCount: lowStockFiltered.length,
      pendingPayrollCount,
      outstandingCashAdvanceBalance: Number(outstandingCashAdvances._sum.remainingBalance || 0),
      pendingCashAdvanceCount,
      kpiAvgAchievement,
      alerts: {
        absentToday: absentToday.map(
          (r) => `${r.employee.firstName} ${r.employee.lastName}`
        ),
        lowStockItems: lowStockFiltered.map((item) => item.name),
        expiringDocuments: expiringDocuments.map((doc) => ({
          title: doc.title,
          expiryDate: doc.expiryDate,
          employee: `${doc.employee.firstName} ${doc.employee.lastName}`,
        })),
      },
      recentActivity: recentActivity.map((log) => ({
        id: log.id,
        action: log.action,
        module: log.module,
        targetId: log.targetId,
        details: log.details,
        userName: log.user.name,
        createdAt: log.createdAt,
      })),
    })
  } catch (error) {
    return handleApiError(error)
  }
}
