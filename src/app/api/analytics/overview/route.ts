import { requirePermission, jsonResponse, handleApiError } from "@/lib/api-utils"
import { computeOverviewMetrics } from "@/lib/analytics-compute"

export async function GET() {
  try {
    const session = await requirePermission("analytics:view")
    const branchId = session.user.activeBranchId || undefined
    const metrics = await computeOverviewMetrics(branchId)
    return jsonResponse({ data: metrics })
  } catch (error) {
    return handleApiError(error)
  }
}
