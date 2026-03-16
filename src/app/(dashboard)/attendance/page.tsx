"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { usePermissions } from "@/hooks/use-permissions"
import { PageHeader } from "@/components/layout/page-header"
import { MetricCard } from "@/components/cards/metric-card"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Clock,
  UserCheck,
  UserX,
  AlertTriangle,
  Plus,
  Pencil,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import { format } from "date-fns"

const ATTENDANCE_STATUSES = [
  { value: "PRESENT", label: "Present" },
  { value: "ABSENT", label: "Absent" },
  { value: "LATE", label: "Late" },
  { value: "HALF_DAY", label: "Half Day" },
  { value: "ON_LEAVE", label: "On Leave" },
]

const recordAttendanceSchema = z.object({
  employeeId: z.string().min(1, "Employee is required"),
  date: z.string().min(1, "Date is required"),
  timeIn: z.string().optional(),
  timeOut: z.string().optional(),
  status: z.enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY", "ON_LEAVE"]),
  reason: z.string().min(1, "Reason is required for manual entry"),
})

type RecordAttendanceForm = z.infer<typeof recordAttendanceSchema>

const editAttendanceSchema = z.object({
  timeIn: z.string().optional(),
  timeOut: z.string().optional(),
  status: z.string().optional(),
  reason: z.string().min(1, "Reason is required for attendance adjustments"),
})

type EditAttendanceForm = z.infer<typeof editAttendanceSchema>

export default function AttendancePage() {
  const { can } = usePermissions()
  const queryClient = useQueryClient()
  const router = useRouter()

  const [page, setPage] = useState(1)
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [employeeFilter, setEmployeeFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [recordDialogOpen, setRecordDialogOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<any>(null)
  const pageSize = 10

  // Fetch attendance records
  const { data, isLoading } = useQuery({
    queryKey: ["attendance", page, dateFrom, dateTo, employeeFilter, statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
      })
      if (dateFrom) params.set("dateFrom", dateFrom)
      if (dateTo) params.set("dateTo", dateTo)
      if (employeeFilter) params.set("employeeId", employeeFilter)
      if (statusFilter) params.set("status", statusFilter)

      const res = await fetch(`/api/attendance?${params}`)
      if (!res.ok) throw new Error("Failed to fetch attendance records")
      return res.json()
    },
  })

  // Fetch employees for dropdown
  const { data: employeesData } = useQuery({
    queryKey: ["employees-list"],
    queryFn: async () => {
      const res = await fetch("/api/employees?pageSize=200")
      if (!res.ok) throw new Error("Failed to fetch employees")
      return res.json()
    },
  })

  // Fetch summary stats
  const { data: summaryData } = useQuery({
    queryKey: ["attendance-summary", dateFrom, dateTo],
    queryFn: async () => {
      // Fetch all records in the date range for summary calculation
      const params = new URLSearchParams({ pageSize: "9999" })
      if (dateFrom) params.set("dateFrom", dateFrom)
      if (dateTo) params.set("dateTo", dateTo)

      const res = await fetch(`/api/attendance?${params}`)
      if (!res.ok) throw new Error("Failed to fetch summary")
      const result = await res.json()
      const records = result.data || []

      const totalPresent = records.filter(
        (r: any) => r.status === "PRESENT" || r.status === "LATE" || r.status === "HALF_DAY"
      ).length
      const totalAbsent = records.filter((r: any) => r.status === "ABSENT").length
      const totalLate = records.filter((r: any) => r.status === "LATE").length

      return { totalPresent, totalAbsent, totalLate }
    },
  })

  // Record attendance mutation
  const recordMutation = useMutation({
    mutationFn: async (formData: RecordAttendanceForm) => {
      const body: any = {
        employeeId: formData.employeeId,
        date: formData.date,
        status: formData.status,
        isManualEntry: true,
        reason: formData.reason,
      }

      if (formData.timeIn) {
        body.timeIn = new Date(`${formData.date}T${formData.timeIn}`).toISOString()
      }
      if (formData.timeOut) {
        body.timeOut = new Date(`${formData.date}T${formData.timeOut}`).toISOString()
      }

      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.error || "Failed to record attendance")
      }

      return res.json()
    },
    onSuccess: () => {
      toast.success("Attendance recorded successfully")
      queryClient.invalidateQueries({ queryKey: ["attendance"] })
      queryClient.invalidateQueries({ queryKey: ["attendance-summary"] })
      setRecordDialogOpen(false)
      recordForm.reset()
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  // Edit attendance mutation
  const editMutation = useMutation({
    mutationFn: async ({ id, formData }: { id: string; formData: EditAttendanceForm }) => {
      const body: any = {
        reason: formData.reason,
      }

      if (formData.status) {
        body.status = formData.status
      }

      if (formData.timeIn) {
        const recordDate = editingRecord?.date
          ? new Date(editingRecord.date).toISOString().split("T")[0]
          : new Date().toISOString().split("T")[0]
        body.timeIn = new Date(`${recordDate}T${formData.timeIn}`).toISOString()
      }

      if (formData.timeOut) {
        const recordDate = editingRecord?.date
          ? new Date(editingRecord.date).toISOString().split("T")[0]
          : new Date().toISOString().split("T")[0]
        body.timeOut = new Date(`${recordDate}T${formData.timeOut}`).toISOString()
      }

      const res = await fetch(`/api/attendance/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.error || "Failed to update attendance")
      }

      return res.json()
    },
    onSuccess: () => {
      toast.success("Attendance record updated")
      queryClient.invalidateQueries({ queryKey: ["attendance"] })
      queryClient.invalidateQueries({ queryKey: ["attendance-summary"] })
      setEditingRecord(null)
      editForm.reset()
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const recordForm = useForm<RecordAttendanceForm>({
    resolver: zodResolver(recordAttendanceSchema),
    defaultValues: {
      employeeId: "",
      date: new Date().toISOString().split("T")[0],
      timeIn: "",
      timeOut: "",
      status: "PRESENT",
      reason: "",
    },
  })

  const editForm = useForm<EditAttendanceForm>({
    resolver: zodResolver(editAttendanceSchema),
    defaultValues: {
      timeIn: "",
      timeOut: "",
      status: "",
      reason: "",
    },
  })

  const records = data?.data || []
  const total = data?.total || 0
  const totalPages = Math.ceil(total / pageSize)
  const employees = employeesData?.data || []

  function formatTime(dateStr: string | null) {
    if (!dateStr) return "--"
    return format(new Date(dateStr), "hh:mm a")
  }

  function handleEditClick(record: any) {
    setEditingRecord(record)
    editForm.reset({
      timeIn: record.timeIn
        ? format(new Date(record.timeIn), "HH:mm")
        : "",
      timeOut: record.timeOut
        ? format(new Date(record.timeOut), "HH:mm")
        : "",
      status: record.status,
      reason: "",
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Attendance" description="Track and manage employee attendance records">
        {can("attendance:create") && (
          <Button onClick={() => setRecordDialogOpen(true)}>
            <Plus className="size-4 mr-1" />
            Record Attendance
          </Button>
        )}
      </PageHeader>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          title="Total Present"
          value={summaryData?.totalPresent ?? 0}
          icon={UserCheck}
          description="Present, late, or half-day"
        />
        <MetricCard
          title="Total Absent"
          value={summaryData?.totalAbsent ?? 0}
          icon={UserX}
          description="Absent for selected period"
        />
        <MetricCard
          title="Total Late"
          value={summaryData?.totalLate ?? 0}
          icon={AlertTriangle}
          description="Late arrivals for selected period"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs text-muted-foreground">Date From</Label>
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value)
              setPage(1)
            }}
            className="w-[160px]"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs text-muted-foreground">Date To</Label>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value)
              setPage(1)
            }}
            className="w-[160px]"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs text-muted-foreground">Employee</Label>
          <Select
            value={employeeFilter}
            onValueChange={(val) => {
              setEmployeeFilter(val === "all" || val === null ? "" : val)
              setPage(1)
            }}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All Employees" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Employees</SelectItem>
              {employees.map((emp: any) => (
                <SelectItem key={emp.id} value={emp.id}>
                  {emp.employeeCode} - {emp.firstName} {emp.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs text-muted-foreground">Status</Label>
          <Select
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val === "all" || val === null ? "" : val)
              setPage(1)
            }}
          >
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {ATTENDANCE_STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Attendance Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Employee</TableHead>
              <TableHead>Time In</TableHead>
              <TableHead>Time Out</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Late (min)</TableHead>
              <TableHead>Undertime (min)</TableHead>
              <TableHead>Manual?</TableHead>
              {can("attendance:edit") && <TableHead className="w-[80px]">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                  Loading...
                </TableCell>
              </TableRow>
            ) : records.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                  <Clock className="mx-auto mb-2 size-8 opacity-50" />
                  No attendance records found
                </TableCell>
              </TableRow>
            ) : (
              records.map((record: any) => (
                <TableRow key={record.id}>
                  <TableCell className="font-medium">
                    {format(new Date(record.date), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-muted-foreground">
                      {record.employee?.employeeCode}
                    </span>
                    <br />
                    {record.employee?.firstName} {record.employee?.lastName}
                  </TableCell>
                  <TableCell>{formatTime(record.timeIn)}</TableCell>
                  <TableCell>{formatTime(record.timeOut)}</TableCell>
                  <TableCell>
                    <StatusBadge status={record.status} />
                  </TableCell>
                  <TableCell>
                    {record.lateMinutes > 0 ? (
                      <span className="text-amber-600 font-medium">{record.lateMinutes}</span>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {record.undertimeMinutes > 0 ? (
                      <span className="text-amber-600 font-medium">{record.undertimeMinutes}</span>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {record.isManualEntry ? (
                      <Badge variant="outline" className="border-blue-500 text-blue-600 dark:text-blue-400">
                        Manual
                      </Badge>
                    ) : (
                      <Badge variant="secondary">System</Badge>
                    )}
                  </TableCell>
                  {can("attendance:edit") && (
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleEditClick(record)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                    </TableCell>
                  )}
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
            Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total}{" "}
            records
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page - 1)}
              disabled={page <= 1}
            >
              <ChevronLeft className="size-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page + 1)}
              disabled={page >= totalPages}
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Record Attendance Dialog */}
      <Dialog open={recordDialogOpen} onOpenChange={setRecordDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Attendance</DialogTitle>
            <DialogDescription>
              Manually record an attendance entry for an employee.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={recordForm.handleSubmit((data) => recordMutation.mutate(data))}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="rec-employee">Employee</Label>
              <Select
                value={recordForm.watch("employeeId")}
                onValueChange={(val) => { if (val !== null) recordForm.setValue("employeeId", val, { shouldValidate: true }) }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((emp: any) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.employeeCode} - {emp.firstName} {emp.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {recordForm.formState.errors.employeeId && (
                <p className="text-xs text-destructive">
                  {recordForm.formState.errors.employeeId.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-date">Date</Label>
              <Input
                id="rec-date"
                type="date"
                {...recordForm.register("date")}
              />
              {recordForm.formState.errors.date && (
                <p className="text-xs text-destructive">
                  {recordForm.formState.errors.date.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="rec-timeIn">Time In</Label>
                <Input
                  id="rec-timeIn"
                  type="time"
                  {...recordForm.register("timeIn")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-timeOut">Time Out</Label>
                <Input
                  id="rec-timeOut"
                  type="time"
                  {...recordForm.register("timeOut")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-status">Status</Label>
              <Select
                value={recordForm.watch("status")}
                onValueChange={(val) => {
                  if (val !== null) recordForm.setValue("status", val as RecordAttendanceForm["status"], {
                    shouldValidate: true,
                  })
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {ATTENDANCE_STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-reason">Reason (required for manual entry)</Label>
              <Textarea
                id="rec-reason"
                placeholder="Why is this being recorded manually?"
                {...recordForm.register("reason")}
              />
              {recordForm.formState.errors.reason && (
                <p className="text-xs text-destructive">
                  {recordForm.formState.errors.reason.message}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRecordDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={recordMutation.isPending}>
                {recordMutation.isPending ? "Recording..." : "Record"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Attendance Dialog */}
      <Dialog open={!!editingRecord} onOpenChange={() => setEditingRecord(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Attendance</DialogTitle>
            <DialogDescription>
              Update attendance for {editingRecord?.employee?.firstName}{" "}
              {editingRecord?.employee?.lastName} on{" "}
              {editingRecord?.date
                ? format(new Date(editingRecord.date), "MMM d, yyyy")
                : ""}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={editForm.handleSubmit((data) =>
              editMutation.mutate({ id: editingRecord.id, formData: data })
            )}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-timeIn">Time In</Label>
                <Input
                  id="edit-timeIn"
                  type="time"
                  {...editForm.register("timeIn")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-timeOut">Time Out</Label>
                <Input
                  id="edit-timeOut"
                  type="time"
                  {...editForm.register("timeOut")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-status">Status</Label>
              <Select
                value={editForm.watch("status") || editingRecord?.status || ""}
                onValueChange={(val) => {
                  if (val !== null) editForm.setValue("status", val, { shouldValidate: true })
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {ATTENDANCE_STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-reason">Reason (required)</Label>
              <Textarea
                id="edit-reason"
                placeholder="Reason for this adjustment"
                {...editForm.register("reason")}
              />
              {editForm.formState.errors.reason && (
                <p className="text-xs text-destructive">
                  {editForm.formState.errors.reason.message}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingRecord(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={editMutation.isPending}>
                {editMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
