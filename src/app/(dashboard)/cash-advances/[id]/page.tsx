"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import { ArrowLeft, Loader2 } from "lucide-react"
import Link from "next/link"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/shared/status-badge"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { usePermissions } from "@/hooks/use-permissions"
import { toast } from "sonner"

const currency = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v)

export default function CashAdvanceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { can } = usePermissions()

  const [confirmAction, setConfirmAction] = useState<string | null>(null)
  const [approveAmount, setApproveAmount] = useState("")
  const [releaseAmount, setReleaseAmount] = useState("")
  const [paymentDialog, setPaymentDialog] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState("")
  const [paymentNotes, setPaymentNotes] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["cash-advance", id],
    queryFn: async () => {
      const res = await fetch(`/api/cash-advances/${id}`)
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
  })

  const actionMutation = useMutation({
    mutationFn: async (body: any) => {
      const res = await fetch(`/api/cash-advances/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Action failed")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Cash advance updated")
      queryClient.invalidateQueries({ queryKey: ["cash-advance", id] })
      setConfirmAction(null)
    },
    onError: (err: Error) => { toast.error(err.message); setConfirmAction(null) },
  })

  const paymentMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/cash-advances/${id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: parseFloat(paymentAmount),
          notes: paymentNotes || undefined,
        }),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Payment failed")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Payment recorded")
      queryClient.invalidateQueries({ queryKey: ["cash-advance", id] })
      setPaymentDialog(false)
      setPaymentAmount("")
      setPaymentNotes("")
    },
    onError: (err: Error) => toast.error(err.message),
  })

  if (isLoading) return <PageSkeleton />

  const ca = data?.data
  if (!ca) return <div className="p-6">Cash advance not found</div>

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Cash Advance — ${ca.employee.firstName} ${ca.employee.lastName}`}
        description={`${ca.employee.employeeCode} · ${ca.employee.department}`}
      >
        <Button variant="outline" render={<Link href="/cash-advances" />}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
      </PageHeader>

      {/* Info Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Status</p>
            <div className="mt-1"><StatusBadge status={ca.status} /></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Requested</p>
            <p className="text-2xl font-bold">{currency(Number(ca.requestedAmount))}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Approved / Released</p>
            <p className="text-2xl font-bold">
              {ca.approvedAmount ? currency(Number(ca.approvedAmount)) : "—"}
              {ca.releasedAmount ? ` / ${currency(Number(ca.releasedAmount))}` : ""}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Remaining Balance</p>
            <p className="text-2xl font-bold text-amber-600">{currency(Number(ca.remainingBalance))}</p>
          </CardContent>
        </Card>
      </div>

      {ca.reason && (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-muted-foreground mb-1">Reason</p>
            <p className="text-sm">{ca.reason}</p>
          </CardContent>
        </Card>
      )}

      {/* Action Buttons */}
      {can("cash-advances:approve") && (
        <div className="flex flex-wrap gap-3">
          {ca.status === "PENDING" && (
            <>
              <Button onClick={() => {
                setApproveAmount(String(Number(ca.requestedAmount)))
                setConfirmAction("approve")
              }}>
                Approve
              </Button>
              <Button variant="destructive" onClick={() => setConfirmAction("reject")}>
                Reject
              </Button>
              <Button variant="outline" onClick={() => setConfirmAction("cancel")}>
                Cancel Request
              </Button>
            </>
          )}
          {ca.status === "APPROVED" && (
            <>
              <Button onClick={() => {
                setReleaseAmount(String(Number(ca.approvedAmount)))
                setConfirmAction("disburse")
              }}>
                Disburse
              </Button>
              <Button variant="outline" onClick={() => setConfirmAction("cancel")}>
                Cancel
              </Button>
            </>
          )}
          {ca.status === "PARTIALLY_PAID" && (
            <Button onClick={() => setPaymentDialog(true)}>
              Record Payment
            </Button>
          )}
        </div>
      )}

      {/* Payment History */}
      {ca.payments?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Payment History</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ca.payments.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-sm">{format(new Date(p.createdAt), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-right text-sm font-medium">{currency(Number(p.amount))}</TableCell>
                    <TableCell className="text-sm">
                      {p.payrollRecord?.period?.name || "Manual"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{p.notes || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Approve Confirm */}
      <ConfirmDialog
        open={confirmAction === "approve"}
        onOpenChange={() => setConfirmAction(null)}
        title="Approve Cash Advance"
        description={`Approve amount: ${currency(parseFloat(approveAmount) || 0)}`}
        confirmText="Approve"
        onConfirm={() => actionMutation.mutate({ action: "approve", approvedAmount: parseFloat(approveAmount) })}
        isLoading={actionMutation.isPending}
      />

      <ConfirmDialog
        open={confirmAction === "reject"}
        onOpenChange={() => setConfirmAction(null)}
        title="Reject Cash Advance"
        description="This will reject the cash advance request."
        confirmText="Reject"
        variant="destructive"
        onConfirm={() => actionMutation.mutate({ action: "reject" })}
        isLoading={actionMutation.isPending}
      />

      <ConfirmDialog
        open={confirmAction === "disburse"}
        onOpenChange={() => setConfirmAction(null)}
        title="Disburse Cash Advance"
        description={`Release amount: ${currency(parseFloat(releaseAmount) || 0)}`}
        confirmText="Disburse"
        onConfirm={() => actionMutation.mutate({ action: "disburse", releasedAmount: parseFloat(releaseAmount) })}
        isLoading={actionMutation.isPending}
      />

      <ConfirmDialog
        open={confirmAction === "cancel"}
        onOpenChange={() => setConfirmAction(null)}
        title="Cancel Cash Advance"
        description="This will cancel the cash advance request."
        confirmText="Cancel Request"
        variant="destructive"
        onConfirm={() => actionMutation.mutate({ action: "cancel" })}
        isLoading={actionMutation.isPending}
      />

      {/* Payment Dialog */}
      <Dialog open={paymentDialog} onOpenChange={setPaymentDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Remaining balance: {currency(Number(ca.remainingBalance))}
            </p>
            <div className="space-y-2">
              <Label>Amount</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                max={Number(ca.remainingBalance)}
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Notes (Optional)</Label>
              <Textarea
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentDialog(false)}>Cancel</Button>
            <Button
              disabled={paymentMutation.isPending || !paymentAmount}
              onClick={() => paymentMutation.mutate()}
            >
              {paymentMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Record Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
