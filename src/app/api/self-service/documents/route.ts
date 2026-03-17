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
    const pageSize = parseInt(searchParams.get("pageSize") || "20")

    const where: any = { employeeId }

    const [data, total] = await Promise.all([
      prisma.document.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.document.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}
