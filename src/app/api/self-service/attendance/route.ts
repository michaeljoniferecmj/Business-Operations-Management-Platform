import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("self-service:view")

    const employeeId = session.user.employeeId
    if (!employeeId) {
      return errorResponse("No employee record linked to your account", 404)
    }

    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "31")
    const month = searchParams.get("month")
    const year = searchParams.get("year")

    const where: any = { employeeId }

    if (month && year) {
      const m = parseInt(month)
      const y = parseInt(year)
      const startDate = new Date(y, m - 1, 1)
      const endDate = new Date(y, m, 0)
      where.date = { gte: startDate, lte: endDate }
    } else if (year) {
      const y = parseInt(year)
      where.date = { gte: new Date(y, 0, 1), lte: new Date(y, 11, 31) }
    }

    const [data, total] = await Promise.all([
      prisma.attendanceRecord.findMany({
        where,
        orderBy: { date: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.attendanceRecord.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}
