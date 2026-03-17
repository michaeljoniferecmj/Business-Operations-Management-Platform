"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { format } from "date-fns"
import { Receipt, ChevronLeft, ChevronRight } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { StatusBadge } from "@/components/shared/status-badge"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { useCurrentUser } from "@/hooks/use-current-user"

const currency = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v)

export default function MyPayslipsPage() {
  const { user } = useCurrentUser()
  const [page, setPage] = useState(1)
  const [selectedPayslip, setSelectedPayslip] = useState<any>(null)
  const pageSize = 10

  const { data, isLoading } = useQuery({
    queryKey: ["self-service-payslips", page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
      })
      const res = await fetch(`/api/self-service/payslips?${params}`)
      if (!res.ok) throw new Error("Failed to fetch payslips")
      return res.json()
    },
    enabled: !!user?.employeeId,
  })

  const records = data?.data || []
  const total = data?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  if (isLoading) return <PageSkeleton />

  if (!user?.employeeId) {
    return (
      <div className="space-y-6">
        <PageHeader title="My Payslips" description="View your payroll records" />
        <Card>
          <CardContent className="py-12 text-center">
            <Receipt className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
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
      <PageHeader title="My Payslips" description="View your payroll records" />

      {/* Payslips Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Period</TableHead>
              <TableHead>Date Range</TableHead>
              <TableHead className="text-right">Gross Pay</TableHead>
              <TableHead className="text-right">Total Deductions</TableHead>
              <TableHead className="text-right">Net Pay</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No payslips found
                </TableCell>
              </TableRow>
            ) : (
              records.map((r: any) => {
                const totalDeductions =
                  Number(r.lateDeductions || 0) +
                  Number(r.undertimeDeductions || 0) +
                  Number(r.cashAdvanceDeductions || 0) +
                  Number(r.otherDeductions || 0)

                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.period?.name}</TableCell>
                    <TableCell className="text-sm">
                      {r.period?.startDate && r.period?.endDate
                        ? `${format(new Date(r.period.startDate), "MMM d")} – ${format(new Date(r.period.endDate), "MMM d, yyyy")}`
                        : "-"}
                    </TableCell>
                    <TableCell className="text-right text-sm">{currency(Number(r.grossPay || 0))}</TableCell>
                    <TableCell className="text-right text-sm">{currency(totalDeductions)}</TableCell>
                    <TableCell className="text-right text-sm font-medium">{currency(Number(r.netPay || 0))}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => setSelectedPayslip(r)}>
                        View
                      </Button>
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

      {/* Payslip Detail Dialog */}
      <Dialog open={!!selectedPayslip} onOpenChange={(open) => { if (!open) setSelectedPayslip(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Payslip Details</DialogTitle>
            <DialogDescription>
              {selectedPayslip?.period?.name}
              {selectedPayslip?.period?.startDate && selectedPayslip?.period?.endDate
                ? ` (${format(new Date(selectedPayslip.period.startDate), "MMM d")} – ${format(new Date(selectedPayslip.period.endDate), "MMM d, yyyy")})`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {selectedPayslip && (
            <div className="space-y-4">
              {/* Earnings */}
              <div>
                <h4 className="mb-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider">Earnings</h4>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span>Base Pay</span>
                    <span>{currency(Number(selectedPayslip.basePay || 0))}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Overtime Pay</span>
                    <span>{currency(Number(selectedPayslip.overtimePay || 0))}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Allowances</span>
                    <span>{currency(Number(selectedPayslip.allowances || 0))}</span>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Deductions */}
              <div>
                <h4 className="mb-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider">Deductions</h4>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span>Late Deductions</span>
                    <span className="text-red-600">-{currency(Number(selectedPayslip.lateDeductions || 0))}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Undertime Deductions</span>
                    <span className="text-red-600">-{currency(Number(selectedPayslip.undertimeDeductions || 0))}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Cash Advance Deductions</span>
                    <span className="text-red-600">-{currency(Number(selectedPayslip.cashAdvanceDeductions || 0))}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Other Deductions</span>
                    <span className="text-red-600">-{currency(Number(selectedPayslip.otherDeductions || 0))}</span>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Totals */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-sm font-medium">
                  <span>Gross Pay</span>
                  <span>{currency(Number(selectedPayslip.grossPay || 0))}</span>
                </div>
                <div className="flex justify-between text-base font-bold">
                  <span>Net Pay</span>
                  <span className="text-emerald-600">{currency(Number(selectedPayslip.netPay || 0))}</span>
                </div>
              </div>
            </div>
          )}

          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>
    </div>
  )
}
