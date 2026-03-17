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
    const pageSize = parseInt(searchParams.get("pageSize") || "10")

    const where: any = {
      employeeId,
      period: {
        status: { in: ["APPROVED", "PAID"] },
      },
    }

    const [data, total] = await Promise.all([
      prisma.payrollRecord.findMany({
        where,
        orderBy: { period: { startDate: "desc" } },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          period: {
            select: {
              id: true,
              name: true,
              startDate: true,
              endDate: true,
              status: true,
            },
          },
        },
      }),
      prisma.payrollRecord.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}
