"use client"

import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import {
  DollarSign,
  Users,
  Package,
  Banknote,
  TrendingUp,
  BarChart3,
  ArrowRight,
} from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { MetricCard } from "@/components/cards/metric-card"
import { MetricSparkline } from "@/components/charts/metric-sparkline"
import { CardSkeleton } from "@/components/shared/loading-skeleton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface OverviewMetrics {
  sales: {
    today: number
    thisWeek: number
    thisMonth: number
    trend: number
  }
  attendance: {
    todayRate: number
    weekAvg: number
  }
  inventory: {
    healthScore: number
    alerts: number
  }
  payroll: {
    lastPeriodTotal: number
    pendingCount: number
  }
  employees: {
    activeCount: number
    departmentBreakdown: { department: string; count: number }[]
  }
}

interface TrendPoint {
  revenue?: number
  attendanceRate?: number
  present?: number
  totalStockValue?: number
  totalNet?: number
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const formatCurrency = (num: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(num)

async function fetchOverview(): Promise<OverviewMetrics> {
  const res = await fetch("/api/analytics/overview")
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || "Failed to fetch analytics overview")
  }
  const json = await res.json()
  return json.data
}

async function fetchSparklineData(module: string): Promise<number[]> {
  const endDate = new Date().toISOString().split("T")[0]
  const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0]

  const res = await fetch(
    `/api/analytics/trends?module=${module}&periodType=daily&startDate=${startDate}&endDate=${endDate}`
  )
  if (!res.ok) return []

  const json = await res.json()
  const data = json.data

  if (!data) return []

  // Different modules return different shapes
  if (module === "sales" && Array.isArray(data)) {
    return data.map((p: TrendPoint) => p.revenue ?? 0)
  }
  if (module === "attendance" && Array.isArray(data)) {
    return data.map((p: TrendPoint) => p.attendanceRate ?? p.present ?? 0)
  }
  if (module === "payroll" && data.periods) {
    return data.periods.map((p: { totalNet: number }) => p.totalNet ?? 0)
  }
  if (module === "inventory") {
    // Inventory is a snapshot, not a trend array
    return []
  }

  if (Array.isArray(data)) {
    return data.map((p: TrendPoint) => {
      const vals = Object.values(p).filter((v) => typeof v === "number")
      return (vals[0] as number) ?? 0
    })
  }

  return []
}

// ---------------------------------------------------------------------------
// Page Component
// ---------------------------------------------------------------------------

export default function AnalyticsPage() {
  const overviewQuery = useQuery({
    queryKey: ["analytics-overview"],
    queryFn: fetchOverview,
  })

  const salesSparkline = useQuery({
    queryKey: ["analytics-sparkline", "sales"],
    queryFn: () => fetchSparklineData("sales"),
  })

  const attendanceSparkline = useQuery({
    queryKey: ["analytics-sparkline", "attendance"],
    queryFn: () => fetchSparklineData("attendance"),
  })

  const payrollSparkline = useQuery({
    queryKey: ["analytics-sparkline", "payroll"],
    queryFn: () => fetchSparklineData("payroll"),
  })

  const inventorySparkline = useQuery({
    queryKey: ["analytics-sparkline", "inventory"],
    queryFn: () => fetchSparklineData("inventory"),
  })

  const metrics = overviewQuery.data
  const isLoading = overviewQuery.isLoading

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Business performance insights and data analysis"
      >
        <Button variant="outline" render={<Link href="/analytics/trends" />}>
          <TrendingUp className="size-4" data-icon="inline-start" />
          Trend Explorer
        </Button>
        <Button variant="outline" render={<Link href="/analytics/comparisons" />}>
          <BarChart3 className="size-4" data-icon="inline-start" />
          Comparisons
        </Button>
      </PageHeader>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          <>
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </>
        ) : (
          <>
            <MetricCard
              title="Revenue (Month)"
              value={formatCurrency(metrics?.sales.thisMonth ?? 0)}
              icon={DollarSign}
              description="Total revenue this month"
              trend={
                metrics?.sales.trend !== undefined
                  ? {
                      value: Math.round(Math.abs(metrics.sales.trend) * 100) / 100,
                      isPositive: metrics.sales.trend >= 0,
                    }
                  : undefined
              }
            />
            <MetricCard
              title="Attendance Rate"
              value={`${metrics?.attendance.todayRate ?? 0}%`}
              icon={Users}
              description={`Week avg: ${metrics?.attendance.weekAvg ?? 0}%`}
              trend={
                metrics?.attendance.weekAvg !== undefined
                  ? {
                      value: metrics.attendance.weekAvg,
                      isPositive: metrics.attendance.weekAvg >= 80,
                    }
                  : undefined
              }
            />
            <MetricCard
              title="Inventory Health"
              value={`${metrics?.inventory.healthScore ?? 0}%`}
              icon={Package}
              description={`${metrics?.inventory.alerts ?? 0} items need attention`}
              trend={
                metrics?.inventory.healthScore !== undefined
                  ? {
                      value: metrics.inventory.healthScore,
                      isPositive: metrics.inventory.healthScore >= 70,
                    }
                  : undefined
              }
            />
            <MetricCard
              title="Net Payroll"
              value={formatCurrency(metrics?.payroll.lastPeriodTotal ?? 0)}
              icon={Banknote}
              description={`${metrics?.payroll.pendingCount ?? 0} pending period(s)`}
            />
          </>
        )}
      </div>

      {/* Sparklines */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SparklineCard
          title="Sales (30 days)"
          data={salesSparkline.data ?? []}
          color="#3b82f6"
          isLoading={salesSparkline.isLoading}
        />
        <SparklineCard
          title="Attendance (30 days)"
          data={attendanceSparkline.data ?? []}
          color="#10b981"
          isLoading={attendanceSparkline.isLoading}
        />
        <SparklineCard
          title="Payroll Periods"
          data={payrollSparkline.data ?? []}
          color="#f59e0b"
          isLoading={payrollSparkline.isLoading}
        />
        <SparklineCard
          title="Inventory"
          data={inventorySparkline.data ?? []}
          color="#8b5cf6"
          isLoading={inventorySparkline.isLoading}
        />
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Trend Explorer</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Analyze sales, attendance, payroll, and inventory trends across
              custom date ranges with daily, weekly, and monthly breakdowns.
            </p>
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/analytics/trends" />}
            >
              Open Trends
              <ArrowRight className="ml-1 size-3.5" />
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Period Comparison</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Compare two time periods side by side to identify growth,
              regressions, and key changes across modules.
            </p>
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/analytics/comparisons" />}
            >
              Open Comparisons
              <ArrowRight className="ml-1 size-3.5" />
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Error State */}
      {overviewQuery.isError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {(overviewQuery.error as Error)?.message ||
            "Something went wrong while loading analytics."}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// SparklineCard
// ---------------------------------------------------------------------------

function SparklineCard({
  title,
  data,
  color,
  isLoading,
}: {
  title: string
  data: number[]
  color: string
  isLoading: boolean
}) {
  return (
    <Card className="py-3">
      <CardContent className="flex items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          {isLoading ? (
            <div className="h-[40px] w-[80px] animate-pulse rounded bg-muted" />
          ) : data.length > 0 ? (
            <MetricSparkline data={data} color={color} width={100} height={40} />
          ) : (
            <p className="text-xs text-muted-foreground">No data</p>
          )}
        </div>
        {!isLoading && data.length > 1 && (
          <TrendIndicator data={data} />
        )}
      </CardContent>
    </Card>
  )
}

function TrendIndicator({ data }: { data: number[] }) {
  if (data.length < 2) return null

  const recent = data.slice(-7)
  const older = data.slice(-14, -7)

  if (recent.length === 0 || older.length === 0) return null

  const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length
  const olderAvg = older.reduce((a, b) => a + b, 0) / older.length
  const change = olderAvg === 0 ? 0 : ((recentAvg - olderAvg) / olderAvg) * 100
  const isUp = change >= 0

  return (
    <span
      className={`text-xs font-medium ${
        isUp
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-red-600 dark:text-red-400"
      }`}
    >
      {isUp ? "+" : ""}
      {Math.round(change)}%
    </span>
  )
}
