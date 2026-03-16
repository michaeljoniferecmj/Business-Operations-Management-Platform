"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { format } from "date-fns"
import {
  Plus,
  Search,
  TrendingUp,
  DollarSign,
  CalendarIcon,
} from "lucide-react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"

import { PageHeader } from "@/components/layout/page-header"
import { TableSkeleton, CardSkeleton } from "@/components/shared/loading-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { usePermissions } from "@/hooks/use-permissions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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

// -------------------------------------------------------------------
// Types
// -------------------------------------------------------------------

interface SaleRecord {
  id: string
  date: string
  employeeId: string
  employee: {
    firstName: string
    lastName: string
    employeeCode: string
  }
  productName: string
  quantity: number
  unitPrice: number | string
  totalAmount: number | string
  createdAt: string
}

interface SalesResponse {
  data: SaleRecord[]
  total: number
  page: number
  pageSize: number
}

interface SalesSummary {
  todayTotal: number
  weekTotal: number
  monthTotal: number
  dailyTrend: { date: string; total: number }[]
  topPerformers: {
    employeeId: string
    employeeName: string
    total: number
    count: number
  }[]
}

interface Employee {
  id: string
  firstName: string
  lastName: string
  employeeCode: string
}

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

const formatCurrency = (num: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    num
  )

const formatShortDate = (dateStr: string) => {
  const d = new Date(dateStr)
  return format(d, "MMM dd")
}

// -------------------------------------------------------------------
// Data-fetching
// -------------------------------------------------------------------

async function fetchSalesSummary(): Promise<SalesSummary> {
  const res = await fetch("/api/sales/summary")
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || "Failed to fetch sales summary")
  }
  return res.json()
}

async function fetchSales(params: {
  page: number
  pageSize: number
  search: string
  employeeId: string
  dateFrom: string
  dateTo: string
}): Promise<SalesResponse> {
  const sp = new URLSearchParams()
  sp.set("page", String(params.page))
  sp.set("pageSize", String(params.pageSize))
  if (params.search) sp.set("search", params.search)
  if (params.employeeId) sp.set("employeeId", params.employeeId)
  if (params.dateFrom) sp.set("dateFrom", params.dateFrom)
  if (params.dateTo) sp.set("dateTo", params.dateTo)

  const res = await fetch(`/api/sales?${sp.toString()}`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || "Failed to fetch sales")
  }
  return res.json()
}

async function fetchEmployees(): Promise<Employee[]> {
  const res = await fetch("/api/employees?pageSize=200")
  if (!res.ok) return []
  const json = await res.json()
  return json.data ?? []
}

// -------------------------------------------------------------------
// Page component
// -------------------------------------------------------------------

export default function SalesPage() {
  const { can } = usePermissions()

  // Filter / pagination state
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [employeeId, setEmployeeId] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [page, setPage] = useState(1)
  const pageSize = 10

  // Debounce search
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
    null
  )
  function handleSearchChange(value: string) {
    setSearch(value)
    if (searchTimeout) clearTimeout(searchTimeout)
    const timeout = setTimeout(() => {
      setDebouncedSearch(value)
      setPage(1)
    }, 300)
    setSearchTimeout(timeout)
  }

  // Queries
  const summaryQuery = useQuery({
    queryKey: ["sales-summary"],
    queryFn: fetchSalesSummary,
  })

  const salesQuery = useQuery({
    queryKey: [
      "sales",
      { page, pageSize, search: debouncedSearch, employeeId, dateFrom, dateTo },
    ],
    queryFn: () =>
      fetchSales({
        page,
        pageSize,
        search: debouncedSearch,
        employeeId,
        dateFrom,
        dateTo,
      }),
  })

  const employeesQuery = useQuery({
    queryKey: ["employees-list"],
    queryFn: fetchEmployees,
  })

  const summary = summaryQuery.data
  const sales = salesQuery.data?.data ?? []
  const total = salesQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const employees = employeesQuery.data ?? []

  return (
    <div className="space-y-6">
      <PageHeader title="Sales" description="Track sales performance and records">
        {can("sales:create") && (
          <Button render={<Link href="/sales/new" />}>
            <Plus className="size-4" data-icon="inline-start" />
            New Sale
          </Button>
        )}
      </PageHeader>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {summaryQuery.isLoading ? (
          <>
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </>
        ) : (
          <>
            <Card className="py-4">
              <CardContent className="flex items-start gap-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <DollarSign className="size-5" />
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-muted-foreground">
                    Today&apos;s Sales
                  </p>
                  <p className="text-2xl font-bold tracking-tight">
                    {formatCurrency(summary?.todayTotal ?? 0)}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="py-4">
              <CardContent className="flex items-start gap-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <CalendarIcon className="size-5" />
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-muted-foreground">
                    This Week
                  </p>
                  <p className="text-2xl font-bold tracking-tight">
                    {formatCurrency(summary?.weekTotal ?? 0)}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="py-4">
              <CardContent className="flex items-start gap-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <TrendingUp className="size-5" />
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-muted-foreground">
                    This Month
                  </p>
                  <p className="text-2xl font-bold tracking-tight">
                    {formatCurrency(summary?.monthTotal ?? 0)}
                  </p>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Sales Trend Chart */}
      {summary?.dailyTrend && summary.dailyTrend.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Daily Sales Trend (Last 14 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={summary.dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatShortDate}
                    className="text-xs"
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis
                    tickFormatter={(v) => `$${v}`}
                    className="text-xs"
                    tick={{ fontSize: 12 }}
                    width={60}
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value)), "Sales"]}
                    labelFormatter={(label) => format(new Date(label), "MMM dd, yyyy")}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "hsl(var(--primary))" }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Top Performers */}
      {summary?.topPerformers && summary.topPerformers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Top Performers This Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee Name</TableHead>
                    <TableHead className="text-right">Total Sales</TableHead>
                    <TableHead className="text-right">Number of Sales</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.topPerformers.map((performer) => (
                    <TableRow key={performer.employeeId}>
                      <TableCell className="font-medium">
                        {performer.employeeName}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(performer.total)}
                      </TableCell>
                      <TableCell className="text-right">
                        {performer.count}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by product..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-8"
          />
        </div>

        <Select
          value={employeeId}
          onValueChange={(val) => {
            setEmployeeId(val === null ? "" : val)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All Employees" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Employees</SelectItem>
            {employees.map((emp) => (
              <SelectItem key={emp.id} value={emp.id}>
                {emp.firstName} {emp.lastName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value)
              setPage(1)
            }}
            className="w-[150px]"
            placeholder="From"
          />
          <span className="text-sm text-muted-foreground">to</span>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value)
              setPage(1)
            }}
            className="w-[150px]"
            placeholder="To"
          />
        </div>

        {(debouncedSearch || employeeId || dateFrom || dateTo) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("")
              setDebouncedSearch("")
              setEmployeeId("")
              setDateFrom("")
              setDateTo("")
              setPage(1)
            }}
          >
            Clear Filters
          </Button>
        )}
      </div>

      {/* Loading */}
      {salesQuery.isLoading && <TableSkeleton rows={6} columns={7} />}

      {/* Error */}
      {salesQuery.isError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {(salesQuery.error as Error)?.message ||
            "Something went wrong while loading sales."}
        </div>
      )}

      {/* Empty */}
      {!salesQuery.isLoading && !salesQuery.isError && sales.length === 0 && (
        <EmptyState
          icon={TrendingUp}
          title="No sales found"
          description={
            debouncedSearch || employeeId || dateFrom || dateTo
              ? "Try adjusting your search or filters."
              : "Get started by recording your first sale."
          }
        />
      )}

      {/* Sales Table */}
      {!salesQuery.isLoading && !salesQuery.isError && sales.length > 0 && (
        <>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Employee</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit Price</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell>
                      {format(new Date(sale.date), "MMM dd, yyyy")}
                    </TableCell>
                    <TableCell>
                      <div>
                        <span className="font-medium">
                          {sale.employee.firstName} {sale.employee.lastName}
                        </span>
                        <p className="text-xs text-muted-foreground">
                          {sale.employee.employeeCode}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>{sale.productName}</TableCell>
                    <TableCell className="text-right">{sale.quantity}</TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(Number(sale.unitPrice))}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(Number(sale.totalAmount))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing{" "}
              <span className="font-medium">
                {(page - 1) * pageSize + 1}
              </span>{" "}
              to{" "}
              <span className="font-medium">
                {Math.min(page * pageSize, total)}
              </span>{" "}
              of <span className="font-medium">{total}</span> sales
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
