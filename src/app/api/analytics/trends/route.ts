import { NextRequest } from "next/server"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import {
  computeSalesTrend,
  computeAttendanceTrend,
  computePayrollSummary,
  computeInventoryHealth,
} from "@/lib/analytics-compute"

const VALID_MODULES = ["sales", "attendance", "payroll", "inventory"] as const
const VALID_PERIOD_TYPES = ["daily", "weekly", "monthly"] as const

type Module = (typeof VALID_MODULES)[number]
type PeriodType = (typeof VALID_PERIOD_TYPES)[number]

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("analytics:view")
    const { searchParams } = new URL(req.url)

    const module = searchParams.get("module") as Module | null
    const periodType = (searchParams.get("periodType") || "daily") as PeriodType
    const startDateParam = searchParams.get("startDate")
    const endDateParam = searchParams.get("endDate")

    if (!module || !VALID_MODULES.includes(module)) {
      return errorResponse(
        "Invalid module. Must be one of: sales, attendance, payroll, inventory",
        422
      )
    }

    if (!VALID_PERIOD_TYPES.includes(periodType)) {
      return errorResponse(
        "Invalid periodType. Must be one of: daily, weekly, monthly",
        422
      )
    }

    if (!startDateParam || !endDateParam) {
      return errorResponse("startDate and endDate are required", 422)
    }

    const startDate = new Date(startDateParam)
    const endDate = new Date(endDateParam)

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return errorResponse("Invalid date format for startDate or endDate", 422)
    }

    if (startDate > endDate) {
      return errorResponse("startDate must be before endDate", 422)
    }

    const branchId = session.user.activeBranchId || undefined

    let data: unknown

    switch (module) {
      case "sales":
        data = await computeSalesTrend(periodType, startDate, endDate, branchId)
        break
      case "attendance":
        data = await computeAttendanceTrend(periodType, startDate, endDate, branchId)
        break
      case "payroll":
        data = await computePayrollSummary(startDate, endDate, branchId)
        break
      case "inventory":
        data = await computeInventoryHealth(branchId)
        break
    }

    return jsonResponse({ data })
  } catch (error) {
    return handleApiError(error)
  }
}
