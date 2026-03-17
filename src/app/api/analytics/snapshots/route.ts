import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import {
  computeSalesTrend,
  computeAttendanceTrend,
  computePayrollSummary,
  computeInventoryHealth,
  computeOverviewMetrics,
} from "@/lib/analytics-compute"
import { z } from "zod"

const VALID_MODULES = ["sales", "attendance", "payroll", "inventory", "overview"] as const
const VALID_PERIOD_TYPES = ["daily", "weekly", "monthly"] as const

const createSnapshotSchema = z.object({
  module: z.enum(VALID_MODULES, { error: "Invalid module" }),
  periodType: z.enum(VALID_PERIOD_TYPES, { error: "Invalid periodType" }),
  periodDate: z.coerce.date({ error: "Invalid periodDate" }),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("analytics:view")
    const { searchParams } = new URL(req.url)

    const module = searchParams.get("module") || undefined
    const periodType = searchParams.get("periodType") || undefined
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")

    const where: Record<string, unknown> = {}

    if (module) where.module = module
    if (periodType) where.periodType = periodType

    if (startDate || endDate) {
      const dateFilter: Record<string, Date> = {}
      if (startDate) {
        const d = new Date(startDate)
        if (!isNaN(d.getTime())) dateFilter.gte = d
      }
      if (endDate) {
        const d = new Date(endDate)
        if (!isNaN(d.getTime())) dateFilter.lte = d
      }
      if (Object.keys(dateFilter).length > 0) {
        where.periodDate = dateFilter
      }
    }

    const branchId = session.user.activeBranchId || undefined
    if (branchId) {
      where.branchId = branchId
    }

    const snapshots = await prisma.analyticsSnapshot.findMany({
      where,
      orderBy: { periodDate: "desc" },
      take: 100,
    })

    return jsonResponse({ data: snapshots })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("analytics:view")
    const body = await req.json()
    const validated = createSnapshotSchema.parse(body)

    const branchId = session.user.activeBranchId || undefined
    const { module, periodType, periodDate } = validated

    // Compute metrics based on module
    let metrics: any = {}

    switch (module) {
      case "sales": {
        const trend = await computeSalesTrend(
          periodType,
          periodDate,
          periodDate,
          branchId
        )
        const totals = trend.reduce(
          (acc, p) => ({
            totalRevenue: acc.totalRevenue + p.revenue,
            totalOrders: acc.totalOrders + p.count,
          }),
          { totalRevenue: 0, totalOrders: 0 }
        )
        metrics = totals
        break
      }
      case "attendance": {
        const trend = await computeAttendanceTrend(
          periodType,
          periodDate,
          periodDate,
          branchId
        )
        const totals = trend.reduce(
          (acc, p) => ({
            present: acc.present + p.present,
            absent: acc.absent + p.absent,
            late: acc.late + p.late,
            total: acc.total + p.total,
          }),
          { present: 0, absent: 0, late: 0, total: 0 }
        )
        metrics = totals
        break
      }
      case "payroll": {
        const summary = await computePayrollSummary(
          periodDate,
          periodDate,
          branchId
        )
        metrics = {
          totalGross: summary.totalGross,
          totalNet: summary.totalNet,
          totalDeductions: summary.totalDeductions,
          employeeCount: summary.employeeCount,
        }
        break
      }
      case "inventory": {
        const health = await computeInventoryHealth(branchId)
        metrics = {
          totalItems: health.totalItems,
          activeItems: health.activeItems,
          outOfStock: health.outOfStock,
          lowStock: health.lowStock,
          totalStockValue: health.totalStockValue,
        }
        break
      }
      case "overview": {
        const overview = await computeOverviewMetrics(branchId)
        metrics = overview as unknown as Record<string, unknown>
        break
      }
    }

    // Find existing snapshot for this combination
    const existing = await prisma.analyticsSnapshot.findFirst({
      where: {
        branchId: branchId ?? null,
        periodType,
        periodDate,
        module,
      },
    })

    let snapshot
    if (existing) {
      snapshot = await prisma.analyticsSnapshot.update({
        where: { id: existing.id },
        data: { metrics },
      })
    } else {
      snapshot = await prisma.analyticsSnapshot.create({
        data: {
          branchId: branchId ?? null,
          periodType,
          periodDate,
          module,
          metrics,
        },
      })
    }

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.COMPUTE,
      module: AuditModule.ANALYTICS,
      targetId: snapshot.id,
      details: { module: validated.module, periodType, periodDate: periodDate.toISOString() },
    })

    return jsonResponse({ data: snapshot }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
