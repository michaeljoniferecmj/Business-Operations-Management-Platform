import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError } from "@/lib/api-utils"

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("workflows:view")
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "20")
    const ruleId = searchParams.get("ruleId") || ""
    const result = searchParams.get("result") || ""

    const where: any = {}
    if (ruleId) {
      where.ruleId = ruleId
    }
    if (result) {
      where.result = result
    }

    const [data, total] = await Promise.all([
      prisma.workflowLog.findMany({
        where,
        orderBy: { triggeredAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          rule: { select: { name: true } },
        },
      }),
      prisma.workflowLog.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}
