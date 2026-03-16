"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { usePermissions } from "@/hooks/use-permissions"
import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"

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

export default function RecordAttendancePage() {
  const { can } = usePermissions()
  const router = useRouter()
  const queryClient = useQueryClient()

  // Fetch employees for dropdown
  const { data: employeesData, isLoading: employeesLoading } = useQuery({
    queryKey: ["employees-list"],
    queryFn: async () => {
      const res = await fetch("/api/employees?pageSize=200")
      if (!res.ok) throw new Error("Failed to fetch employees")
      return res.json()
    },
  })

  const form = useForm<RecordAttendanceForm>({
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

  const mutation = useMutation({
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
      router.push("/attendance")
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const employees = employeesData?.data || []

  if (!can("attendance:create")) {
    return (
      <div className="space-y-6">
        <PageHeader title="Record Attendance" />
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            You do not have permission to record attendance.
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Record Attendance" description="Manually record an attendance entry">
        <Button variant="outline" render={<Link href="/attendance" />}>
          <ArrowLeft className="size-4 mr-1" />
          Back to Attendance
        </Button>
      </PageHeader>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Attendance Entry</CardTitle>
          <CardDescription>
            Fill in the details below. All manual entries require a reason.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={form.handleSubmit((data) => mutation.mutate(data))}
            className="space-y-5"
          >
            <div className="space-y-1.5">
              <Label htmlFor="employeeId">Employee</Label>
              <Select
                value={form.watch("employeeId")}
                onValueChange={(val) => {
                  if (val !== null) form.setValue("employeeId", val, { shouldValidate: true })
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={employeesLoading ? "Loading employees..." : "Select employee"} />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((emp: any) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.employeeCode} - {emp.firstName} {emp.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.employeeId && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.employeeId.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                {...form.register("date")}
              />
              {form.formState.errors.date && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.date.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="timeIn">Time In</Label>
                <Input
                  id="timeIn"
                  type="time"
                  {...form.register("timeIn")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="timeOut">Time Out</Label>
                <Input
                  id="timeOut"
                  type="time"
                  {...form.register("timeOut")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="status">Status</Label>
              <Select
                value={form.watch("status")}
                onValueChange={(val) => {
                  if (val !== null) form.setValue("status", val as RecordAttendanceForm["status"], {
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
              {form.formState.errors.status && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.status.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reason">Reason</Label>
              <Textarea
                id="reason"
                placeholder="Explain why this attendance is being recorded manually (e.g., system was down, late submission, etc.)"
                rows={3}
                {...form.register("reason")}
              />
              {form.formState.errors.reason && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.reason.message}
                </p>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Recording..." : "Record Attendance"}
              </Button>
              <Button type="button" variant="outline" onClick={() => router.push("/attendance")}>
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
