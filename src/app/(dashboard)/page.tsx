"use client"

import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import {
  DollarSign,
  Users,
  Clock,
  Package,
  Plus,
  AlertTriangle,
  Activity,
  UserPlus,
  ShoppingCart,
  ClipboardList,
  Boxes,
  Banknote,
  HandCoins,
  Target,
  FileBarChart,
} from "lucide-react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts"
import { formatDistanceToNow } from "date-fns"

import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"

const currency = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v)

export default function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const res = await fetch("/api/dashboard")
      if (!res.ok) throw new Error("Failed to fetch dashboard data")
      return res.json()
    },
  })

  const { data: salesSummary } = useQuery({
    queryKey: ["sales-summary"],
    queryFn: async () => {
      const res = await fetch("/api/sales/summary")
      if (!res.ok) throw new Error("Failed to fetch sales summary")
      return res.json()
    },
  })

  const d = data?.data || data || {}
  const salesMetrics = d.salesMetrics || {}
  const attendanceToday = d.attendanceToday || {}
  const alerts = d.alerts || {}
  const recentActivity = d.recentActivity || []
  const dailyTrend = salesSummary?.data?.dailyTrend || salesSummary?.dailyTrend || d.salesTrend || []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Business operations overview"
      />

      {/* Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCardItem
          title="Sales Today"
          value={isLoading ? undefined : currency(salesMetrics.today || 0)}
          icon={<DollarSign className="h-5 w-5" />}
          description="Today's revenue"
        />
        <MetricCardItem
          title="Active Employees"
          value={isLoading ? undefined : String(d.activeEmployees || 0)}
          icon={<Users className="h-5 w-5" />}
          description="Currently active"
        />
        <MetricCardItem
          title="Attendance Today"
          value={isLoading ? undefined : `${attendanceToday.present || 0} present`}
          icon={<Clock className="h-5 w-5" />}
          description={`${attendanceToday.absent || 0} absent, ${attendanceToday.late || 0} late`}
        />
        <MetricCardItem
          title="Low Stock Items"
          value={isLoading ? undefined : String(d.lowStockCount || 0)}
          icon={<Package className="h-5 w-5" />}
          description="Below reorder threshold"
          alert={(d.lowStockCount || 0) > 0}
        />
      </div>

      {/* Phase 2 Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCardItem
          title="Pending Payroll"
          value={isLoading ? undefined : String(d.pendingPayrollCount || 0)}
          icon={<Banknote className="h-5 w-5" />}
          description="Draft or processing periods"
          alert={(d.pendingPayrollCount || 0) > 0}
        />
        <MetricCardItem
          title="Cash Advances Outstanding"
          value={isLoading ? undefined : currency(d.outstandingCashAdvanceBalance || 0)}
          icon={<HandCoins className="h-5 w-5" />}
          description={`${d.pendingCashAdvanceCount || 0} pending approval`}
          alert={(d.pendingCashAdvanceCount || 0) > 0}
        />
        <MetricCardItem
          title="KPI Achievement"
          value={isLoading ? undefined : `${d.kpiAvgAchievement || 0}%`}
          icon={<Target className="h-5 w-5" />}
          description="Average monthly achievement"
        />
      </div>

      {/* Alerts */}
      {!isLoading && (
        (alerts.absentToday?.length > 0 || alerts.lowStockItems?.length > 0 || alerts.expiringDocuments?.length > 0 || (d.pendingCashAdvanceCount || 0) > 0) && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {alerts.absentToday?.length > 0 && (
              <Card className="border-yellow-200 bg-yellow-50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-yellow-800">
                    <AlertTriangle className="h-4 w-4" />
                    Absent Today ({alerts.absentToday.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1">
                    {alerts.absentToday.slice(0, 5).map((name: string, i: number) => (
                      <p key={i} className="text-sm text-yellow-700">{name}</p>
                    ))}
                    {alerts.absentToday.length > 5 && (
                      <p className="text-xs text-yellow-600">+{alerts.absentToday.length - 5} more</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
            {alerts.lowStockItems?.length > 0 && (
              <Card className="border-red-200 bg-red-50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-red-800">
                    <Package className="h-4 w-4" />
                    Low Stock ({alerts.lowStockItems.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1">
                    {alerts.lowStockItems.slice(0, 5).map((name: string, i: number) => (
                      <p key={i} className="text-sm text-red-700">{name}</p>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
            {alerts.expiringDocuments?.length > 0 && (
              <Card className="border-orange-200 bg-orange-50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-orange-800">
                    <AlertTriangle className="h-4 w-4" />
                    Expiring Documents ({alerts.expiringDocuments.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1">
                    {alerts.expiringDocuments.slice(0, 5).map((doc: any, i: number) => (
                      <p key={i} className="text-sm text-orange-700">
                        {doc.title} — {doc.employeeName}
                      </p>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
            {(d.pendingCashAdvanceCount || 0) > 0 && (
              <Card className="border-amber-200 bg-amber-50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-amber-800">
                    <HandCoins className="h-4 w-4" />
                    Cash Advances Pending ({d.pendingCashAdvanceCount})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-amber-700">
                    {d.pendingCashAdvanceCount} cash advance request{d.pendingCashAdvanceCount > 1 ? "s" : ""} awaiting approval
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        )
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Sales Trend (14 days)</CardTitle>
          </CardHeader>
          <CardContent>
            {dailyTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={dailyTrend}>
                  <defs>
                    <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(220, 70%, 50%)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(220, 70%, 50%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12 }}
                    tickFormatter={(v) => {
                      const d = new Date(v)
                      return `${d.getMonth() + 1}/${d.getDate()}`
                    }}
                  />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => [currency(Number(value)), "Sales"]}
                    labelFormatter={(label) => new Date(label).toLocaleDateString()}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="hsl(220, 70%, 50%)"
                    fill="url(#salesGradient)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[250px] items-center justify-center text-sm text-muted-foreground">
                No sales data available
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Attendance This Week</CardTitle>
          </CardHeader>
          <CardContent>
            {(d.attendanceWeek?.length > 0) ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={d.attendanceWeek}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12 }}
                    tickFormatter={(v) => {
                      const d = new Date(v)
                      return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()]
                    }}
                  />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="present" fill="hsl(142, 71%, 45%)" name="Present" stackId="a" />
                  <Bar dataKey="late" fill="hsl(48, 96%, 53%)" name="Late" stackId="a" />
                  <Bar dataKey="absent" fill="hsl(0, 84%, 60%)" name="Absent" stackId="a" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[250px] items-center justify-center text-sm text-muted-foreground">
                No attendance data for this week
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Button variant="outline" className="h-auto flex-col gap-2 py-4" render={<Link href="/employees/new" />}>
              <UserPlus className="h-5 w-5" />
              <span className="text-xs">Add Employee</span>
            </Button>
            <Button variant="outline" className="h-auto flex-col gap-2 py-4" render={<Link href="/attendance/record" />}>
              <ClipboardList className="h-5 w-5" />
              <span className="text-xs">Record Attendance</span>
            </Button>
            <Button variant="outline" className="h-auto flex-col gap-2 py-4" render={<Link href="/sales/new" />}>
              <ShoppingCart className="h-5 w-5" />
              <span className="text-xs">New Sale</span>
            </Button>
            <Button variant="outline" className="h-auto flex-col gap-2 py-4" render={<Link href="/inventory/new" />}>
              <Boxes className="h-5 w-5" />
              <span className="text-xs">Add Stock Item</span>
            </Button>
            <Button variant="outline" className="h-auto flex-col gap-2 py-4" render={<Link href="/payroll/new" />}>
              <Banknote className="h-5 w-5" />
              <span className="text-xs">New Payroll Period</span>
            </Button>
            <Button variant="outline" className="h-auto flex-col gap-2 py-4" render={<Link href="/reports" />}>
              <FileBarChart className="h-5 w-5" />
              <span className="text-xs">View Reports</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm font-medium">
            <Activity className="h-4 w-4" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recentActivity.length > 0 ? (
            <div className="space-y-3">
              {recentActivity.map((entry: any) => (
                <div key={entry.id} className="flex items-center justify-between gap-4 text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <Badge variant="outline" className="shrink-0 text-xs">
                      {entry.action}
                    </Badge>
                    <span className="truncate">
                      <span className="font-medium">{entry.user?.name || "System"}</span>
                      {" — "}
                      <span className="text-muted-foreground">{entry.module}</span>
                    </span>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No recent activity</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function MetricCardItem({
  title,
  value,
  icon,
  description,
  alert,
}: {
  title: string
  value: string | undefined
  icon: React.ReactNode
  description: string
  alert?: boolean
}) {
  return (
    <Card className={alert ? "border-red-200" : ""}>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{title}</p>
            {value !== undefined ? (
              <p className={`text-2xl font-bold ${alert ? "text-red-600" : ""}`}>{value}</p>
            ) : (
              <Skeleton className="h-8 w-24" />
            )}
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
          <div className={`rounded-lg p-3 ${alert ? "bg-red-100 text-red-600" : "bg-muted text-muted-foreground"}`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
