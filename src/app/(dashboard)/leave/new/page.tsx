"use client"

import { useMemo } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { differenceInCalendarDays } from "date-fns"
import { toast } from "sonner"
import { useMutation } from "@tanstack/react-query"

import { createLeaveRequestSchema, type CreateLeaveRequestInput } from "@/lib/validators/leave"
import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { useCurrentUser } from "@/hooks/use-current-user"

interface FormValues {
  leaveType: string
  startDate: string
  endDate: string
  reason: string
}

const leaveTypes = [
  { value: "VACATION", label: "Vacation" },
  { value: "SICK", label: "Sick" },
  { value: "PERSONAL", label: "Personal" },
  { value: "MATERNITY", label: "Maternity" },
  { value: "PATERNITY", label: "Paternity" },
  { value: "UNPAID", label: "Unpaid" },
  { value: "OTHER", label: "Other" },
]

export default function NewLeaveRequestPage() {
  const router = useRouter()
  const { user } = useCurrentUser()

  const form = useForm<FormValues>({
    resolver: zodResolver(createLeaveRequestSchema) as any,
    defaultValues: {
      leaveType: "",
      startDate: "",
      endDate: "",
      reason: "",
    },
  })

  const startDate = form.watch("startDate")
  const endDate = form.watch("endDate")

  const calculatedDays = useMemo(() => {
    if (!startDate || !endDate) return null
    const start = new Date(startDate)
    const end = new Date(endDate)
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return null
    const diff = differenceInCalendarDays(end, start) + 1
    return diff > 0 ? diff : null
  }, [startDate, endDate])

  const submitMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const res = await fetch("/api/leave-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leaveType: values.leaveType,
          startDate: values.startDate,
          endDate: values.endDate,
          reason: values.reason || undefined,
        }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to submit leave request")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Leave request submitted successfully")
      router.push("/leave")
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const onSubmit = (values: FormValues) => {
    submitMutation.mutate(values)
  }

  if (!user?.employeeId) {
    return (
      <div className="space-y-6">
        <PageHeader title="New Leave Request" description="Submit a new leave request" />
        <Card>
          <CardContent className="py-12 text-center">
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
      <PageHeader title="New Leave Request" description="Submit a new leave request" />

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Leave Request Form</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Leave Type */}
            <div className="space-y-2">
              <Label htmlFor="leaveType">Leave Type</Label>
              <Select
                value={form.watch("leaveType")}
                onValueChange={(v) => {
                  if (v !== null) {
                    form.setValue("leaveType", v, { shouldValidate: true })
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select leave type" />
                </SelectTrigger>
                <SelectContent>
                  {leaveTypes.map((lt) => (
                    <SelectItem key={lt.value} value={lt.value}>
                      {lt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.leaveType && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.leaveType.message}
                </p>
              )}
            </div>

            {/* Date Range */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="startDate">Start Date</Label>
                <Input
                  id="startDate"
                  type="date"
                  {...form.register("startDate")}
                />
                {form.formState.errors.startDate && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.startDate.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate">End Date</Label>
                <Input
                  id="endDate"
                  type="date"
                  {...form.register("endDate")}
                />
                {form.formState.errors.endDate && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.endDate.message}
                  </p>
                )}
              </div>
            </div>

            {/* Calculated Days */}
            {calculatedDays !== null && (
              <div className="rounded-lg border bg-muted/50 px-4 py-3">
                <p className="text-sm text-muted-foreground">
                  Total days: <span className="font-semibold text-foreground">{calculatedDays} day{calculatedDays !== 1 ? "s" : ""}</span>
                </p>
              </div>
            )}

            {/* Reason */}
            <div className="space-y-2">
              <Label htmlFor="reason">Reason (optional)</Label>
              <Textarea
                id="reason"
                placeholder="Provide a reason for your leave request..."
                {...form.register("reason")}
              />
              {form.formState.errors.reason && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.reason.message}
                </p>
              )}
            </div>

            {/* Submit */}
            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" disabled={submitMutation.isPending}>
                {submitMutation.isPending ? "Submitting..." : "Submit Leave Request"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/leave")}
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
