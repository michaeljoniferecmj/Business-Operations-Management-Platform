"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { format } from "date-fns"
import { CalendarCheck, ChevronLeft, ChevronRight } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { StatusBadge } from "@/components/shared/status-badge"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { useCurrentUser } from "@/hooks/use-current-user"

const months = [
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
]

const currentYear = new Date().getFullYear()
const years = Array.from({ length: 5 }, (_, i) => ({
  value: String(currentYear - i),
  label: String(currentYear - i),
}))

export default function MyAttendancePage() {
  const { user } = useCurrentUser()
  const now = new Date()
  const [month, setMonth] = useState(String(now.getMonth() + 1))
  const [year, setYear] = useState(String(now.getFullYear()))
  const [page, setPage] = useState(1)
  const pageSize = 31

  const { data, isLoading } = useQuery({
    queryKey: ["self-service-attendance", month, year, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        month,
        year,
        page: page.toString(),
        pageSize: pageSize.toString(),
      })
      const res = await fetch(`/api/self-service/attendance?${params}`)
      if (!res.ok) throw new Error("Failed to fetch attendance")
      return res.json()
    },
    enabled: !!user?.employeeId,
  })

  const records = data?.data || []
  const total = data?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  const presentCount = records.filter((r: any) => r.status === "PRESENT").length
  const absentCount = records.filter((r: any) => r.status === "ABSENT").length
  const lateCount = records.filter((r: any) => r.status === "LATE").length
  const onLeaveCount = records.filter((r: any) => r.status === "ON_LEAVE").length

  if (isLoading) return <PageSkeleton />

  if (!user?.employeeId) {
    return (
      <div className="space-y-6">
        <PageHeader title="My Attendance" description="View your attendance records" />
        <Card>
          <CardContent className="py-12 text-center">
            <CalendarCheck className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="text-lg font-semibold">No Employee Record</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Your account is not linked to an employee record. Please contact your administrator.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="My Attendance" description="View your attendance records" />

      {/* Month/Year Selector */}
      <div className="flex items-center gap-3">
        <Select
          value={month}
          onValueChange={(v) => {
            if (v !== null) {
              setMonth(v)
              setPage(1)
            }
          }}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Month" />
          </SelectTrigger>
          <SelectContent>
            {months.map((m) => (
              <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={year}
          onValueChange={(v) => {
            if (v !== null) {
              setYear(v)
              setPage(1)
            }
          }}
        >
          <SelectTrigger className="w-[120px]">
            <SelectValue placeholder="Year" />
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => (
              <SelectItem key={y.value} value={y.value}>{y.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Days Present</p>
            <p className="text-2xl font-bold text-emerald-600">{presentCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Days Absent</p>
            <p className="text-2xl font-bold text-red-600">{absentCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Days Late</p>
            <p className="text-2xl font-bold text-amber-600">{lateCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Days On Leave</p>
            <p className="text-2xl font-bold text-blue-600">{onLeaveCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Attendance Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Time In</TableHead>
              <TableHead>Time Out</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Late (min)</TableHead>
              <TableHead className="text-right">Undertime (min)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  No attendance records found for this period
                </TableCell>
              </TableRow>
            ) : (
              records.map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">
                    {format(new Date(r.date), "MMM d, yyyy (EEE)")}
                  </TableCell>
                  <TableCell className="text-sm">
                    {r.timeIn ? format(new Date(r.timeIn), "h:mm a") : "-"}
                  </TableCell>
                  <TableCell className="text-sm">
                    {r.timeOut ? format(new Date(r.timeOut), "h:mm a") : "-"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                  </TableCell>
                  <TableCell className="text-right text-sm">
                    {r.lateMinutes > 0 ? r.lateMinutes : "-"}
                  </TableCell>
                  <TableCell className="text-right text-sm">
                    {r.undertimeMinutes > 0 ? r.undertimeMinutes : "-"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage((p) => p - 1)} disabled={page <= 1}>
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages}>
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
