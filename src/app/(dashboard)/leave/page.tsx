"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { format, differenceInCalendarDays, parseISO } from "date-fns"
import { Plus, ChevronLeft, ChevronRight } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/shared/status-badge"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { usePermissions } from "@/hooks/use-permissions"
import { useCurrentUser } from "@/hooks/use-current-user"

const leaveTypeColors: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; className?: string }> = {
  VACATION: { variant: "outline", className: "border-blue-500 text-blue-600 dark:text-blue-400" },
  SICK: { variant: "destructive" },
  PERSONAL: { variant: "outline", className: "border-purple-500 text-purple-600 dark:text-purple-400" },
  MATERNITY: { variant: "outline", className: "border-pink-500 text-pink-600 dark:text-pink-400" },
  PATERNITY: { variant: "outline", className: "border-teal-500 text-teal-600 dark:text-teal-400" },
  UNPAID: { variant: "secondary" },
  OTHER: { variant: "secondary" },
}

const leaveTypeLabels: Record<string, string> = {
  VACATION: "Vacation",
  SICK: "Sick",
  PERSONAL: "Personal",
  MATERNITY: "Maternity",
  PATERNITY: "Paternity",
  UNPAID: "Unpaid",
  OTHER: "Other",
}

function LeaveTypeBadge({ type }: { type: string }) {
  const config = leaveTypeColors[type] || { variant: "secondary" as const }
  return (
    <Badge variant={config.variant} className={config.className}>
      {leaveTypeLabels[type] || type}
    </Badge>
  )
}

export default function LeaveRequestsPage() {
  const { can } = usePermissions()
  const { user } = useCurrentUser()
  const queryClient = useQueryClient()

  const canViewAll = can("leave:view-all")
  const canApprove = can("leave:approve")
  const canRequest = can("leave:request")

  const [page, setPage] = useState(1)
  const [status, setStatus] = useState("")
  const pageSize = 10

  // Review dialog state
  const [reviewDialog, setReviewDialog] = useState<{
    open: boolean
    id: string
    action: "approve" | "reject"
    employeeName: string
  }>({ open: false, id: "", action: "approve", employeeName: "" })
  const [reviewNote, setReviewNote] = useState("")

  // Cancel dialog state
  const [cancelDialog, setCancelDialog] = useState<{ open: boolean; id: string }>({
    open: false,
    id: "",
  })

  const { data, isLoading } = useQuery({
    queryKey: ["leave-requests", page, status],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
      })
      if (status) params.set("status", status)
      const res = await fetch(`/api/leave-requests?${params}`)
      if (!res.ok) throw new Error("Failed to fetch leave requests")
      return res.json()
    },
  })

  const reviewMutation = useMutation({
    mutationFn: async ({ id, action, note }: { id: string; action: "approve" | "reject"; note: string }) => {
      const res = await fetch(`/api/leave-requests/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reviewNote: note || undefined }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to review leave request")
      }
      return res.json()
    },
    onSuccess: (_, variables) => {
      toast.success(
        variables.action === "approve"
          ? "Leave request approved"
          : "Leave request rejected"
      )
      queryClient.invalidateQueries({ queryKey: ["leave-requests"] })
      setReviewDialog({ open: false, id: "", action: "approve", employeeName: "" })
      setReviewNote("")
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/leave-requests/${id}`, {
        method: "DELETE",
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to cancel leave request")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Leave request cancelled")
      queryClient.invalidateQueries({ queryKey: ["leave-requests"] })
      setCancelDialog({ open: false, id: "" })
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const requests = data?.data || []
  const total = data?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  if (isLoading) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <PageHeader title="Leave Requests" description="Manage leave requests">
        {canRequest && (
          <Button render={<Link href="/leave/new" />}>
            <Plus className="mr-2 h-4 w-4" /> New Request
          </Button>
        )}
      </PageHeader>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v === "all" || v === null ? "" : v)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="APPROVED">Approved</SelectItem>
            <SelectItem value="REJECTED">Rejected</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Leave Requests Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {canViewAll && <TableHead>Employee</TableHead>}
              <TableHead>Leave Type</TableHead>
              <TableHead>Start Date</TableHead>
              <TableHead>End Date</TableHead>
              <TableHead className="text-right">Days</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canViewAll ? 8 : 7} className="py-8 text-center text-muted-foreground">
                  No leave requests found
                </TableCell>
              </TableRow>
            ) : (
              requests.map((r: any) => {
                const startDate = parseISO(r.startDate)
                const endDate = parseISO(r.endDate)
                const days = differenceInCalendarDays(endDate, startDate) + 1
                const isOwn = r.employeeId === user?.employeeId
                const isPending = r.status === "PENDING"

                return (
                  <TableRow key={r.id}>
                    {canViewAll && (
                      <TableCell>
                        <div className="font-medium">
                          {r.employee?.firstName} {r.employee?.lastName}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {r.employee?.department}
                        </div>
                      </TableCell>
                    )}
                    <TableCell>
                      <LeaveTypeBadge type={r.leaveType} />
                    </TableCell>
                    <TableCell className="text-sm">
                      {format(startDate, "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-sm">
                      {format(endDate, "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-right text-sm">
                      {days}
                    </TableCell>
                    <TableCell className="max-w-[150px] truncate text-sm text-muted-foreground">
                      {r.reason || "-"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {isPending && canApprove && !isOwn && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-emerald-600"
                              onClick={() =>
                                setReviewDialog({
                                  open: true,
                                  id: r.id,
                                  action: "approve",
                                  employeeName: `${r.employee?.firstName} ${r.employee?.lastName}`,
                                })
                              }
                            >
                              Approve
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() =>
                                setReviewDialog({
                                  open: true,
                                  id: r.id,
                                  action: "reject",
                                  employeeName: `${r.employee?.firstName} ${r.employee?.lastName}`,
                                })
                              }
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        {isPending && isOwn && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              setCancelDialog({ open: true, id: r.id })
                            }
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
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

      {/* Review Dialog */}
      <Dialog
        open={reviewDialog.open}
        onOpenChange={(open) => {
          if (!open) {
            setReviewDialog({ open: false, id: "", action: "approve", employeeName: "" })
            setReviewNote("")
          }
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {reviewDialog.action === "approve" ? "Approve" : "Reject"} Leave Request
            </DialogTitle>
            <DialogDescription>
              {reviewDialog.action === "approve"
                ? `Approve the leave request from ${reviewDialog.employeeName}?`
                : `Reject the leave request from ${reviewDialog.employeeName}?`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reviewNote">Review Note (optional)</Label>
            <Textarea
              id="reviewNote"
              placeholder="Add a note..."
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setReviewDialog({ open: false, id: "", action: "approve", employeeName: "" })
                setReviewNote("")
              }}
            >
              Cancel
            </Button>
            <Button
              variant={reviewDialog.action === "approve" ? "default" : "destructive"}
              disabled={reviewMutation.isPending}
              onClick={() =>
                reviewMutation.mutate({
                  id: reviewDialog.id,
                  action: reviewDialog.action,
                  note: reviewNote,
                })
              }
            >
              {reviewMutation.isPending
                ? "Processing..."
                : reviewDialog.action === "approve"
                  ? "Approve"
                  : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Dialog */}
      <Dialog
        open={cancelDialog.open}
        onOpenChange={(open) => {
          if (!open) setCancelDialog({ open: false, id: "" })
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Cancel Leave Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel this leave request? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCancelDialog({ open: false, id: "" })}
            >
              Keep Request
            </Button>
            <Button
              variant="destructive"
              disabled={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate(cancelDialog.id)}
            >
              {cancelMutation.isPending ? "Cancelling..." : "Cancel Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
