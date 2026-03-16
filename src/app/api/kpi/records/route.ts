import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError } from "@/lib/api-utils"

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("kpi:view")
    const { searchParams } = new URL(req.url)

    const definitionId = searchParams.get("definitionId") || ""
    const employeeId = searchParams.get("employeeId") || ""
    const department = searchParams.get("department") || ""
    const periodType = searchParams.get("periodType") || ""
    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "20")

    const where: any = {}
    if (definitionId) where.definitionId = definitionId
    if (employeeId) where.employeeId = employeeId
    if (department) where.employee = { department }
    if (periodType) where.periodType = periodType

    const [data, total] = await Promise.all([
      prisma.kpiRecord.findMany({
        where,
        orderBy: { periodStart: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          definition: { select: { name: true, unit: true, targetType: true } },
          employee: { select: { firstName: true, lastName: true, employeeCode: true, department: true } },
        },
      }),
      prisma.kpiRecord.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}
