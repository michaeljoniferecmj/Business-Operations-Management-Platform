"use client"

import { useState, useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  subDays,
  subMonths,
  format,
  startOfMonth,
  endOfMonth,
} from "date-fns"
import { TrendingUp } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { TrendChart } from "@/components/charts/trend-chart"
import { CardSkeleton } from "@/components/shared/loading-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SalesTrendPoint {
  date: string
  revenue: number
  count: number
  avgOrderValue: number
}

interface AttendanceTrendPoint {
  date: string
  present: number
  absent: number
  late: number
  onLeave: number
  total: number
  attendanceRate: number
}

interface PayrollSummary {
  totalGross: number
  totalNet: number
  totalDeductions: number
  employeeCount: number
  avgNetPay: number
  periods: {
    id: string
    name: string
    startDate: string
    endDate: string
    status: string
    totalNet: number
    recordCount: number
  }[]
}

interface InventoryHealth {
  totalItems: number
  activeItems: number
  outOfStock: number
  lowStock: number
  totalStockValue: number
  categories: { name: string; count: number; value: number }[]
}

type ModuleType = "sales" | "attendance" | "payroll" | "inventory"

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const formatCurrency = (num: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(num)

const formatNumber = (num: number) =>
  new Intl.NumberFormat("en-US").format(Math.round(num * 100) / 100)

interface PeriodPreset {
  label: string
  startDate: Date
  endDate: Date
  periodType: "daily" | "weekly" | "monthly"
}

function getPresets(): PeriodPreset[] {
  const now = new Date()
  return [
    {
      label: "Last 7 days",
      startDate: subDays(now, 7),
      endDate: now,
      periodType: "daily",
    },
    {
      label: "Last 30 days",
      startDate: subDays(now, 30),
      endDate: now,
      periodType: "daily",
    },
    {
      label: "Last 3 months",
      startDate: startOfMonth(subMonths(now, 3)),
      endDate: endOfMonth(now),
      periodType: "weekly",
    },
    {
      label: "Last 12 months",
      startDate: startOfMonth(subMonths(now, 12)),
      endDate: endOfMonth(now),
      periodType: "monthly",
    },
  ]
}

async function fetchTrends(
  module: string,
  periodType: string,
  startDate: Date,
  endDate: Date
): Promise<any> {
  const params = new URLSearchParams({
    module,
    periodType,
    startDate: format(startDate, "yyyy-MM-dd"),
    endDate: format(endDate, "yyyy-MM-dd"),
  })

  const res = await fetch(`/api/analytics/trends?${params.toString()}`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || "Failed to fetch trends")
  }
  const json = await res.json()
  return json.data
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function TrendsPage() {
  const [activeModule, setActiveModule] = useState<ModuleType>("sales")
  const [activePreset, setActivePreset] = useState(1) // default: Last 30 days
  const presets = useMemo(() => getPresets(), [])

  const preset = presets[activePreset]

  const trendsQuery = useQuery({
    queryKey: [
      "analytics-trends",
      activeModule,
      preset.periodType,
      preset.startDate.toISOString(),
      preset.endDate.toISOString(),
    ],
    queryFn: () =>
      fetchTrends(activeModule, preset.periodType, preset.startDate, preset.endDate),
  })

  const data = trendsQuery.data
  const isLoading = trendsQuery.isLoading
  const isError = trendsQuery.isError

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trend Explorer"
        description="Analyze business trends across modules and time periods"
      />

      {/* Module Tabs */}
      <Tabs
        defaultValue="sales"
        onValueChange={(val: any) => {
          if (val) setActiveModule(val as ModuleType)
        }}
      >
        <TabsList>
          <TabsTrigger value="sales">Sales</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="payroll">Payroll</TabsTrigger>
        </TabsList>

        {/* Period Presets */}
        <div className="flex flex-wrap gap-2 mt-4">
          {presets.map((p, i) => (
            <Button
              key={p.label}
              variant={activePreset === i ? "default" : "outline"}
              size="sm"
              onClick={() => setActivePreset(i)}
            >
              {p.label}
            </Button>
          ))}
        </div>

        {/* Chart Content for each module tab */}
        <TabsContent value="sales" className="mt-4">
          {isLoading ? (
            <CardSkeleton />
          ) : isError ? (
            <ErrorCard error={trendsQuery.error as Error} />
          ) : (
            <SalesTrendView data={data as SalesTrendPoint[] | undefined} />
          )}
        </TabsContent>

        <TabsContent value="attendance" className="mt-4">
          {isLoading ? (
            <CardSkeleton />
          ) : isError ? (
            <ErrorCard error={trendsQuery.error as Error} />
          ) : (
            <AttendanceTrendView
              data={data as AttendanceTrendPoint[] | undefined}
            />
          )}
        </TabsContent>

        <TabsContent value="inventory" className="mt-4">
          {isLoading ? (
            <CardSkeleton />
          ) : isError ? (
            <ErrorCard error={trendsQuery.error as Error} />
          ) : (
            <InventoryView data={data as InventoryHealth | undefined} />
          )}
        </TabsContent>

        <TabsContent value="payroll" className="mt-4">
          {isLoading ? (
            <CardSkeleton />
          ) : isError ? (
            <ErrorCard error={trendsQuery.error as Error} />
          ) : (
            <PayrollTrendView data={data as PayrollSummary | undefined} />
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Sales Trend View
// ---------------------------------------------------------------------------

function SalesTrendView({ data }: { data: SalesTrendPoint[] | undefined }) {
  if (!data || data.length === 0) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="No sales data"
        description="No sales data available for the selected period."
      />
    )
  }

  const total = data.reduce((sum, p) => sum + p.revenue, 0)
  const avg = total / data.length
  const min = Math.min(...data.map((p) => p.revenue))
  const max = Math.max(...data.map((p) => p.revenue))

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Sales Revenue</CardTitle>
        </CardHeader>
        <CardContent>
          <TrendChart
            data={data}
            dataKeys={["revenue"]}
            type="area"
            colors={["#3b82f6"]}
            height={350}
            xAxisKey="date"
          />
        </CardContent>
      </Card>

      <SummaryStats
        items={[
          { label: "Total Revenue", value: formatCurrency(total) },
          { label: "Average", value: formatCurrency(avg) },
          { label: "Min", value: formatCurrency(min) },
          { label: "Max", value: formatCurrency(max) },
        ]}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Attendance Trend View
// ---------------------------------------------------------------------------

function AttendanceTrendView({
  data,
}: {
  data: AttendanceTrendPoint[] | undefined
}) {
  if (!data || data.length === 0) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="No attendance data"
        description="No attendance data available for the selected period."
      />
    )
  }

  const totalPresent = data.reduce((sum, p) => sum + p.present, 0)
  const totalAbsent = data.reduce((sum, p) => sum + p.absent, 0)
  const totalLate = data.reduce((sum, p) => sum + p.late, 0)
  const totalAll = data.reduce((sum, p) => sum + p.total, 0)
  const avgRate =
    data.length > 0
      ? data.reduce((sum, p) => sum + p.attendanceRate, 0) / data.length
      : 0

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">
            Attendance Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent>
          <TrendChart
            data={data}
            dataKeys={["present", "absent", "late"]}
            type="bar"
            colors={["#10b981", "#ef4444", "#f59e0b"]}
            height={350}
            xAxisKey="date"
            stacked
          />
        </CardContent>
      </Card>

      <SummaryStats
        items={[
          { label: "Total Records", value: formatNumber(totalAll) },
          { label: "Present", value: formatNumber(totalPresent) },
          { label: "Absent", value: formatNumber(totalAbsent) },
          { label: "Late", value: formatNumber(totalLate) },
          { label: "Avg Rate", value: `${formatNumber(avgRate)}%` },
        ]}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Payroll Trend View
// ---------------------------------------------------------------------------

function PayrollTrendView({ data }: { data: PayrollSummary | undefined }) {
  if (!data || data.periods.length === 0) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="No payroll data"
        description="No payroll data available for the selected period."
      />
    )
  }

  const chartData = data.periods.map((p) => ({
    date: p.startDate,
    totalNet: p.totalNet,
    name: p.name,
  }))

  const netValues = data.periods.map((p) => p.totalNet)
  const min = Math.min(...netValues)
  const max = Math.max(...netValues)

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">
            Net Pay by Period
          </CardTitle>
        </CardHeader>
        <CardContent>
          <TrendChart
            data={chartData}
            dataKeys={["totalNet"]}
            type="bar"
            colors={["#3b82f6"]}
            height={350}
            xAxisKey="date"
          />
        </CardContent>
      </Card>

      <SummaryStats
        items={[
          { label: "Total Gross", value: formatCurrency(data.totalGross) },
          { label: "Total Net", value: formatCurrency(data.totalNet) },
          { label: "Total Deductions", value: formatCurrency(data.totalDeductions) },
          { label: "Avg Net Pay", value: formatCurrency(data.avgNetPay) },
          { label: "Employees", value: formatNumber(data.employeeCount) },
          { label: "Min Period", value: formatCurrency(min) },
          { label: "Max Period", value: formatCurrency(max) },
        ]}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Inventory View
// ---------------------------------------------------------------------------

function InventoryView({ data }: { data: InventoryHealth | undefined }) {
  if (!data) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="No inventory data"
        description="No inventory data available."
      />
    )
  }

  const chartData = data.categories.map((c) => ({
    name: c.name,
    count: c.count,
    value: c.value,
  }))

  return (
    <div className="space-y-4">
      {chartData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">
              Stock Value by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TrendChart
              data={chartData}
              dataKeys={["value"]}
              type="bar"
              colors={["#8b5cf6"]}
              height={350}
              xAxisKey="name"
              xAxisFormatter={(v: string) => v}
            />
          </CardContent>
        </Card>
      )}

      <SummaryStats
        items={[
          { label: "Total Items", value: formatNumber(data.totalItems) },
          { label: "Active Items", value: formatNumber(data.activeItems) },
          { label: "Out of Stock", value: formatNumber(data.outOfStock) },
          { label: "Low Stock", value: formatNumber(data.lowStock) },
          {
            label: "Total Stock Value",
            value: formatCurrency(data.totalStockValue),
          },
        ]}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Shared Components
// ---------------------------------------------------------------------------

function SummaryStats({
  items,
}: {
  items: { label: string; value: string }[]
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item) => (
        <Card key={item.label} className="py-3">
          <CardContent className="space-y-0.5">
            <p className="text-xs font-medium text-muted-foreground">
              {item.label}
            </p>
            <p className="text-lg font-semibold tracking-tight">{item.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function ErrorCard({ error }: { error: Error }) {
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
      {error?.message || "Something went wrong while loading trend data."}
    </div>
  )
}
