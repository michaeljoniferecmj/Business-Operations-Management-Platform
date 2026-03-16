import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError } from "@/lib/api-utils"

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("sales:view")

    const now = new Date()

    // Today: start and end of current day
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)

    // This week: Monday to Sunday
    const dayOfWeek = now.getDay()
    // getDay() returns 0=Sun, 1=Mon, ... 6=Sat
    // We want Monday as start of week
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset)
    const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7)

    // This month: first day to last day
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1)

    // Last 14 days for daily trend
    const trendStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13)

    // Run all queries in parallel
    const [todayAgg, weekAgg, monthAgg, trendData, topPerformers] = await Promise.all([
      // Today's total
      prisma.saleRecord.aggregate({
        _sum: { totalAmount: true },
        where: {
          date: { gte: todayStart, lt: todayEnd },
        },
      }),

      // This week's total
      prisma.saleRecord.aggregate({
        _sum: { totalAmount: true },
        where: {
          date: { gte: weekStart, lt: weekEnd },
        },
      }),

      // This month's total
      prisma.saleRecord.aggregate({
        _sum: { totalAmount: true },
        where: {
          date: { gte: monthStart, lt: monthEnd },
        },
      }),

      // Daily trend for last 14 days
      prisma.saleRecord.groupBy({
        by: ["date"],
        _sum: { totalAmount: true },
        where: {
          date: { gte: trendStart, lt: todayEnd },
        },
        orderBy: { date: "asc" },
      }),

      // Top performers this month (top 5 by total sales amount)
      prisma.saleRecord.groupBy({
        by: ["employeeId"],
        _sum: { totalAmount: true },
        _count: { id: true },
        where: {
          date: { gte: monthStart, lt: monthEnd },
        },
        orderBy: {
          _sum: { totalAmount: "desc" },
        },
        take: 5,
      }),
    ])

    // Fetch employee names for top performers
    const performerIds = topPerformers.map((p) => p.employeeId)
    const employees = await prisma.employee.findMany({
      where: { id: { in: performerIds } },
      select: { id: true, firstName: true, lastName: true },
    })

    const employeeMap = new Map(employees.map((e) => [e.id, `${e.firstName} ${e.lastName}`]))

    // Build daily trend array with all 14 days (fill gaps with 0)
    const dailyTrend: { date: string; total: number }[] = []
    for (let i = 0; i < 14; i++) {
      const d = new Date(trendStart.getFullYear(), trendStart.getMonth(), trendStart.getDate() + i)
      const dateStr = d.toISOString().split("T")[0]
      const match = trendData.find((t) => {
        const tDate = new Date(t.date).toISOString().split("T")[0]
        return tDate === dateStr
      })
      dailyTrend.push({
        date: dateStr,
        total: match?._sum?.totalAmount ? Number(match._sum.totalAmount) : 0,
      })
    }

    return jsonResponse({
      todayTotal: Number(todayAgg._sum.totalAmount || 0),
      weekTotal: Number(weekAgg._sum.totalAmount || 0),
      monthTotal: Number(monthAgg._sum.totalAmount || 0),
      dailyTrend,
      topPerformers: topPerformers.map((p) => ({
        employeeId: p.employeeId,
        employeeName: employeeMap.get(p.employeeId) || "Unknown",
        total: Number(p._sum.totalAmount || 0),
        count: p._count.id,
      })),
    })
  } catch (error) {
    return handleApiError(error)
  }
}
