import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError } from "@/lib/api-utils"

export async function GET(req: NextRequest) {
  try {
    await requirePermission("documents:view")
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10")
    const category = searchParams.get("category") || ""
    const search = searchParams.get("search") || ""
    const expiring = searchParams.get("expiring") === "true"

    const where: any = {}

    if (category) {
      where.category = category
    }

    if (search) {
      where.title = { contains: search, mode: "insensitive" }
    }

    if (expiring) {
      const now = new Date()
      const thirtyDaysFromNow = new Date()
      thirtyDaysFromNow.setDate(now.getDate() + 30)
      where.expiryDate = {
        not: null,
        gte: now,
        lte: thirtyDaysFromNow,
      }
    }

    const [data, total] = await Promise.all([
      prisma.document.findMany({
        where,
        include: {
          employee: {
            select: { firstName: true, lastName: true, employeeCode: true },
          },
        },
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
