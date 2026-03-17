import { NextRequest } from "next/server"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { computePeriodComparison } from "@/lib/analytics-compute"

const VALID_MODULES = ["sales", "attendance", "payroll", "inventory"] as const

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("analytics:view")
    const { searchParams } = new URL(req.url)

    const module = searchParams.get("module")
    const currentStartParam = searchParams.get("currentStart")
    const currentEndParam = searchParams.get("currentEnd")
    const previousStartParam = searchParams.get("previousStart")
    const previousEndParam = searchParams.get("previousEnd")

    if (!module || !(VALID_MODULES as readonly string[]).includes(module)) {
      return errorResponse(
        "Invalid module. Must be one of: sales, attendance, payroll, inventory",
        422
      )
    }

    if (!currentStartParam || !currentEndParam || !previousStartParam || !previousEndParam) {
      return errorResponse(
        "currentStart, currentEnd, previousStart, and previousEnd are required",
        422
      )
    }

    const currentStart = new Date(currentStartParam)
    const currentEnd = new Date(currentEndParam)
    const previousStart = new Date(previousStartParam)
    const previousEnd = new Date(previousEndParam)

    if (
      isNaN(currentStart.getTime()) ||
      isNaN(currentEnd.getTime()) ||
      isNaN(previousStart.getTime()) ||
      isNaN(previousEnd.getTime())
    ) {
      return errorResponse("Invalid date format in one or more date parameters", 422)
    }

    const branchId = session.user.activeBranchId || undefined

    const data = await computePeriodComparison(
      module,
      currentStart,
      currentEnd,
      previousStart,
      previousEnd,
      branchId
    )

    return jsonResponse({ data })
  } catch (error) {
    return handleApiError(error)
  }
}
