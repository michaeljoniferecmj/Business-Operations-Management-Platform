"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import { ArrowLeft, Calculator, CheckCircle, DollarSign, Loader2 } from "lucide-react"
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
import { StatusBadge } from "@/components/shared/status-badge"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { toast } from "sonner"

const currency = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v)

export default function PayrollDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()

  const [confirmAction, setConfirmAction] = useState<string | null>(null)
  const [adjustDialog, setAdjustDialog] = useState<any>(null)
  const [adjustValues, setAdjustValues] = useState({ allowances: "", otherDeductions: "", overtimeHours: "" })

  const { data, isLoading } = useQuery({
    queryKey: ["payroll-period", id],
    queryFn: async () => {
      const res = await fetch(`/api/payroll/${id}`)
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
  })

  const computeMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/payroll/${id}/compute`, { method: "POST" })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to compute")
      }
      return res.json()
    },
    onSuccess: (d) => {
      toast.success(`Computed payroll for ${d.data.recordsProcessed} employees`)
      queryClient.invalidateQueries({ queryKey: ["payroll-period", id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const statusMutation = useMutation({
    mutationFn: async (status: string) => {
      const res = await fetch(`/api/payroll/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to update")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Status updated")
      queryClient.invalidateQueries({ queryKey: ["payroll-period", id] })
      setConfirmAction(null)
    },
    onError: (err: Error) => { toast.error(err.message); setConfirmAction(null) },
  })

  const adjustMutation = useMutation({
    mutationFn: async ({ recordId, values }: { recordId: string; values: any }) => {
      const res = await fetch(`/api/payroll/${id}/records/${recordId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to adjust")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Record adjusted")
      queryClient.invalidateQueries({ queryKey: ["payroll-period", id] })
      setAdjustDialog(null)
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/payroll/${id}`, { method: "DELETE" })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to delete")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Period deleted")
      router.push("/payroll")
    },
    onError: (err: Error) => { toast.error(err.message); setConfirmAction(null) },
  })

  if (isLoading) return <PageSkeleton />

  const period = data?.data
  if (!period) return <div className="p-6">Period not found</div>

  const totals = period.totals || { totalGross: 0, totalNet: 0, totalDeductions: 0, employeeCount: 0 }

  return (
    <div className="space-y-6">
      <PageHeader
        title={period.name}
        description={`${format(new Date(period.startDate), "MMM d")} – ${format(new Date(period.endDate), "MMM d, yyyy")}`}
      >
        <Button variant="outline" render={<Link href="/payroll" />}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
      </PageHeader>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Status</p>
            <div className="mt-1"><StatusBadge status={period.status} /></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Employees</p>
            <p className="text-2xl font-bold">{totals.employeeCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Total Gross</p>
            <p className="text-2xl font-bold">{currency(totals.totalGross)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Total Net</p>
            <p className="text-2xl font-bold text-emerald-600">{currency(totals.totalNet)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        {period.status === "DRAFT" && (
          <>
            <Button onClick={() => computeMutation.mutate()} disabled={computeMutation.isPending}>
              {computeMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Calculator className="mr-2 h-4 w-4" />}
              Compute Payroll
            </Button>
            <Button variant="destructive" onClick={() => setConfirmAction("delete")}>
              Delete Period
            </Button>
          </>
        )}
        {period.status === "PROCESSING" && (
          <>
            <Button onClick={() => computeMutation.mutate()} disabled={computeMutation.isPending} variant="outline">
              {computeMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Calculator className="mr-2 h-4 w-4" />}
              Recompute
            </Button>
            <Button onClick={() => setConfirmAction("APPROVED")}>
              <CheckCircle className="mr-2 h-4 w-4" /> Approve
            </Button>
          </>
        )}
        {period.status === "APPROVED" && (
          <Button onClick={() => setConfirmAction("PAID")}>
            <DollarSign className="mr-2 h-4 w-4" /> Mark as Paid
          </Button>
        )}
      </div>

      {/* Payroll Records Table */}
      {period.records?.length > 0 && (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Department</TableHead>
                <TableHead className="text-right">Base Pay</TableHead>
                <TableHead className="text-right">Overtime</TableHead>
                <TableHead className="text-right">Allowances</TableHead>
                <TableHead className="text-right">Deductions</TableHead>
                <TableHead className="text-right">Net Pay</TableHead>
                <TableHead>Status</TableHead>
                {period.status === "PROCESSING" && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {period.records.map((r: any) => {
                const totalDeductions =
                  Number(r.lateDeductions) + Number(r.undertimeDeductions) +
                  Number(r.cashAdvanceDeductions) + Number(r.otherDeductions)
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div className="font-medium">{r.employee.firstName} {r.employee.lastName}</div>
                      <div className="text-xs text-muted-foreground">{r.employee.employeeCode}</div>
                    </TableCell>
                    <TableCell className="text-sm">{r.employee.department}</TableCell>
                    <TableCell className="text-right text-sm">{currency(Number(r.basePay))}</TableCell>
                    <TableCell className="text-right text-sm">{currency(Number(r.overtimePay))}</TableCell>
                    <TableCell className="text-right text-sm">{currency(Number(r.allowances))}</TableCell>
                    <TableCell className="text-right text-sm text-red-600">{currency(totalDeductions)}</TableCell>
                    <TableCell className="text-right text-sm font-semibold">{currency(Number(r.netPay))}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    {period.status === "PROCESSING" && (
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setAdjustDialog(r)
                            setAdjustValues({
                              allowances: String(Number(r.allowances)),
                              otherDeductions: String(Number(r.otherDeductions)),
                              overtimeHours: String(Number(r.overtimeHours)),
                            })
                          }}
                        >
                          Adjust
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Status transition confirm dialog */}
      <ConfirmDialog
        open={confirmAction === "APPROVED" || confirmAction === "PAID"}
        onOpenChange={() => setConfirmAction(null)}
        title={confirmAction === "APPROVED" ? "Approve Payroll" : "Mark as Paid"}
        description={
          confirmAction === "APPROVED"
            ? "This will finalize all payroll records. This action cannot be undone."
            : "This will mark the payroll period as paid."
        }
        confirmText={confirmAction === "APPROVED" ? "Approve" : "Mark Paid"}
        onConfirm={() => statusMutation.mutate(confirmAction!)}
        isLoading={statusMutation.isPending}
      />

      <ConfirmDialog
        open={confirmAction === "delete"}
        onOpenChange={() => setConfirmAction(null)}
        title="Delete Payroll Period"
        description="This will permanently delete this payroll period and all records. This cannot be undone."
        confirmText="Delete"
        variant="destructive"
        onConfirm={() => deleteMutation.mutate()}
        isLoading={deleteMutation.isPending}
      />

      {/* Adjust Dialog */}
      <Dialog open={!!adjustDialog} onOpenChange={() => setAdjustDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Adjust — {adjustDialog?.employee?.firstName} {adjustDialog?.employee?.lastName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Allowances</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={adjustValues.allowances}
                onChange={(e) => setAdjustValues((v) => ({ ...v, allowances: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Overtime Hours</Label>
              <Input
                type="number"
                step="0.5"
                min="0"
                value={adjustValues.overtimeHours}
                onChange={(e) => setAdjustValues((v) => ({ ...v, overtimeHours: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Other Deductions</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={adjustValues.otherDeductions}
                onChange={(e) => setAdjustValues((v) => ({ ...v, otherDeductions: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjustDialog(null)}>Cancel</Button>
            <Button
              disabled={adjustMutation.isPending}
              onClick={() => {
                adjustMutation.mutate({
                  recordId: adjustDialog.id,
                  values: {
                    allowances: parseFloat(adjustValues.allowances) || 0,
                    otherDeductions: parseFloat(adjustValues.otherDeductions) || 0,
                    overtimeHours: parseFloat(adjustValues.overtimeHours) || 0,
                  },
                })
              }}
            >
              {adjustMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Adjustment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
