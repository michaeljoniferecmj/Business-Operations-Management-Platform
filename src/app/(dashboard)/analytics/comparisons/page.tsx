"use client"

import { useState, useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  subMonths,
  format,
  startOfMonth,
  endOfMonth,
  startOfDay,
  endOfDay,
} from "date-fns"
import { BarChart3, ArrowUp, ArrowDown, Minus } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { ComparisonChart } from "@/components/charts/comparison-chart"
import { CardSkeleton } from "@/components/shared/loading-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ModuleType = "sales" | "attendance" | "payroll" | "inventory"

interface PeriodComparisonResult {
  current: Record<string, number>
  previous: Record<string, number>
  changes: {
    field: string
    currentValue: number
    previousValue: number
    changePercent: number
  }[]
}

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
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(num)

const FIELD_LABELS: Record<string, string> = {
  totalRevenue: "Total Revenue",
  totalOrders: "Total Orders",
  totalQuantity: "Total Quantity",
  avgOrderValue: "Avg Order Value",
  total: "Total Records",
  present: "Present",
  absent: "Absent",
  late: "Late",
  onLeave: "On Leave",
  attendanceRate: "Attendance Rate",
  totalGross: "Gross Pay",
  totalNet: "Net Pay",
  totalDeductions: "Total Deductions",
  employeeCount: "Employees",
  avgNetPay: "Avg Net Pay",
  periodCount: "Payroll Periods",
  totalItems: "Total Items",
  activeItems: "Active Items",
  outOfStock: "Out of Stock",
  lowStock: "Low Stock",
  totalStockValue: "Total Stock Value",
}

function getFieldLabel(field: string): string {
  return FIELD_LABELS[field] || field.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())
}

function isMonetaryField(field: string): boolean {
  return [
    "totalRevenue",
    "avgOrderValue",
    "totalGross",
    "totalNet",
    "totalDeductions",
    "avgNetPay",
    "totalStockValue",
  ].includes(field)
}

function isPercentField(field: string): boolean {
  return ["attendanceRate"].includes(field)
}

function formatFieldValue(field: string, value: number): string {
  if (isMonetaryField(field)) return formatCurrency(value)
  if (isPercentField(field)) return `${formatNumber(value)}%`
  return formatNumber(value)
}

type ComparisonPreset = {
  label: string
  getCurrent: () => { start: Date; end: Date }
  getPrevious: () => { start: Date; end: Date }
}

function getComparisonPresets(): ComparisonPreset[] {
  const now = new Date()
  return [
    {
      label: "vs Last Month",
      getCurrent: () => ({
        start: startOfMonth(now),
        end: endOfMonth(now),
      }),
      getPrevious: () => ({
        start: startOfMonth(subMonths(now, 1)),
        end: endOfMonth(subMonths(now, 1)),
      }),
    },
    {
      label: "vs Last Quarter",
      getCurrent: () => ({
        start: startOfMonth(subMonths(now, 2)),
        end: endOfMonth(now),
      }),
      getPrevious: () => ({
        start: startOfMonth(subMonths(now, 5)),
        end: endOfMonth(subMonths(now, 3)),
      }),
    },
  ]
}

async function fetchComparison(
  module: string,
  currentStart: Date,
  currentEnd: Date,
  previousStart: Date,
  previousEnd: Date
): Promise<PeriodComparisonResult> {
  const params = new URLSearchParams({
    module,
    currentStart: format(currentStart, "yyyy-MM-dd"),
    currentEnd: format(currentEnd, "yyyy-MM-dd"),
    previousStart: format(previousStart, "yyyy-MM-dd"),
    previousEnd: format(previousEnd, "yyyy-MM-dd"),
  })

  const res = await fetch(`/api/analytics/comparisons?${params.toString()}`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || "Failed to fetch comparison data")
  }
  const json = await res.json()
  return json.data
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ComparisonsPage() {
  const [module, setModule] = useState<ModuleType>("sales")
  const presets = useMemo(() => getComparisonPresets(), [])

  const now = useMemo(() => new Date(), [])
  const [currentStart, setCurrentStart] = useState(
    format(startOfMonth(now), "yyyy-MM-dd")
  )
  const [currentEnd, setCurrentEnd] = useState(
    format(endOfMonth(now), "yyyy-MM-dd")
  )
  const [previousStart, setPreviousStart] = useState(
    format(startOfMonth(subMonths(now, 1)), "yyyy-MM-dd")
  )
  const [previousEnd, setPreviousEnd] = useState(
    format(endOfMonth(subMonths(now, 1)), "yyyy-MM-dd")
  )

  function applyPreset(preset: ComparisonPreset) {
    const cur = preset.getCurrent()
    const prev = preset.getPrevious()
    setCurrentStart(format(cur.start, "yyyy-MM-dd"))
    setCurrentEnd(format(cur.end, "yyyy-MM-dd"))
    setPreviousStart(format(prev.start, "yyyy-MM-dd"))
    setPreviousEnd(format(prev.end, "yyyy-MM-dd"))
  }

  const comparisonQuery = useQuery({
    queryKey: [
      "analytics-comparison",
      module,
      currentStart,
      currentEnd,
      previousStart,
      previousEnd,
    ],
    queryFn: () =>
      fetchComparison(
        module,
        startOfDay(new Date(currentStart)),
        endOfDay(new Date(currentEnd)),
        startOfDay(new Date(previousStart)),
        endOfDay(new Date(previousEnd))
      ),
    enabled:
      !!currentStart && !!currentEnd && !!previousStart && !!previousEnd,
  })

  const data = comparisonQuery.data
  const isLoading = comparisonQuery.isLoading
  const isError = comparisonQuery.isError

  // Prepare chart data from changes - split into two arrays for ComparisonChart
  const currentChartData = useMemo(() => {
    if (!data?.changes) return []
    return data.changes.map((c) => ({
      field: getFieldLabel(c.field),
      value: c.currentValue,
    }))
  }, [data])

  const previousChartData = useMemo(() => {
    if (!data?.changes) return []
    return data.changes.map((c) => ({
      field: getFieldLabel(c.field),
      value: c.previousValue,
    }))
  }, [data])

  // Build metric cards from the top 4 fields
  const topFields = useMemo(() => {
    if (!data?.changes) return []
    return data.changes.slice(0, 4)
  }, [data])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Period Comparison"
        description="Compare business metrics across two time periods"
      />

      {/* Module Selector + Presets */}
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={module}
          onValueChange={(v) => {
            if (v !== null) setModule(v as ModuleType)
          }}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Select Module" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="sales">Sales</SelectItem>
            <SelectItem value="attendance">Attendance</SelectItem>
            <SelectItem value="payroll">Payroll</SelectItem>
            <SelectItem value="inventory">Inventory</SelectItem>
          </SelectContent>
        </Select>

        {presets.map((preset) => (
          <Button
            key={preset.label}
            variant="outline"
            size="sm"
            onClick={() => applyPreset(preset)}
          >
            {preset.label}
          </Button>
        ))}
      </div>

      {/* Date Range Inputs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Current Period</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2">
            <Input
              type="date"
              value={currentStart}
              onChange={(e) => setCurrentStart(e.target.value)}
              className="w-[160px]"
            />
            <span className="text-sm text-muted-foreground">to</span>
            <Input
              type="date"
              value={currentEnd}
              onChange={(e) => setCurrentEnd(e.target.value)}
              className="w-[160px]"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Compare To</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2">
            <Input
              type="date"
              value={previousStart}
              onChange={(e) => setPreviousStart(e.target.value)}
              className="w-[160px]"
            />
            <span className="text-sm text-muted-foreground">to</span>
            <Input
              type="date"
              value={previousEnd}
              onChange={(e) => setPreviousEnd(e.target.value)}
              className="w-[160px]"
            />
          </CardContent>
        </Card>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {(comparisonQuery.error as Error)?.message ||
            "Something went wrong while loading comparison data."}
        </div>
      )}

      {/* Results */}
      {!isLoading && !isError && data && (
        <>
          {/* Side-by-side Metric Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {topFields.map((field) => (
              <ComparisonMetricCard
                key={field.field}
                field={field.field}
                currentValue={field.currentValue}
                previousValue={field.previousValue}
                changePercent={field.changePercent}
              />
            ))}
          </div>

          {/* Comparison Chart */}
          {currentChartData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium">
                  Side-by-Side Comparison
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ComparisonChart
                  currentData={currentChartData}
                  previousData={previousChartData}
                  dataKey="value"
                  currentLabel={`${currentStart} to ${currentEnd}`}
                  previousLabel={`${previousStart} to ${previousEnd}`}
                  xAxisKey="field"
                  height={400}
                />
              </CardContent>
            </Card>
          )}

          {/* Changes Table */}
          {data.changes.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium">
                  Detailed Changes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Metric</TableHead>
                        <TableHead className="text-right">Current</TableHead>
                        <TableHead className="text-right">Previous</TableHead>
                        <TableHead className="text-right">Change</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.changes.map((change) => (
                        <TableRow key={change.field}>
                          <TableCell className="font-medium">
                            {getFieldLabel(change.field)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatFieldValue(
                              change.field,
                              change.currentValue
                            )}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatFieldValue(
                              change.field,
                              change.previousValue
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <ChangeIndicator
                              percent={change.changePercent}
                              field={change.field}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              icon={BarChart3}
              title="No comparison data"
              description="No data available for the selected periods and module."
            />
          )}
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Components
// ---------------------------------------------------------------------------

function ComparisonMetricCard({
  field,
  currentValue,
  previousValue,
  changePercent,
}: {
  field: string
  currentValue: number
  previousValue: number
  changePercent: number
}) {
  // For fields like "absent" or "outOfStock", negative change is positive
  const isNegativeGood = ["absent", "outOfStock", "lowStock", "totalDeductions"].includes(field)
  const isPositive = isNegativeGood ? changePercent <= 0 : changePercent >= 0

  return (
    <Card className="py-4">
      <CardContent className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground">
          {getFieldLabel(field)}
        </p>
        <div className="flex items-baseline gap-2">
          <p className="text-xl font-bold tracking-tight">
            {formatFieldValue(field, currentValue)}
          </p>
          <span
            className={`inline-flex items-center gap-0.5 text-xs font-medium ${
              changePercent === 0
                ? "text-muted-foreground"
                : isPositive
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-red-600 dark:text-red-400"
            }`}
          >
            {changePercent > 0 ? (
              <ArrowUp className="size-3" />
            ) : changePercent < 0 ? (
              <ArrowDown className="size-3" />
            ) : (
              <Minus className="size-3" />
            )}
            {Math.abs(changePercent)}%
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          was {formatFieldValue(field, previousValue)}
        </p>
      </CardContent>
    </Card>
  )
}

function ChangeIndicator({
  percent,
  field,
}: {
  percent: number
  field: string
}) {
  const isNegativeGood = ["absent", "outOfStock", "lowStock", "totalDeductions"].includes(field)
  const isPositive = isNegativeGood ? percent <= 0 : percent >= 0

  if (percent === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Minus className="size-3" />
        0%
      </span>
    )
  }

  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium ${
        isPositive
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-red-600 dark:text-red-400"
      }`}
    >
      {percent > 0 ? (
        <ArrowUp className="size-3" />
      ) : (
        <ArrowDown className="size-3" />
      )}
      {Math.abs(percent)}%
    </span>
  )
}
