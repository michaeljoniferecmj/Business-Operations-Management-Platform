"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { format } from "date-fns"
import { Banknote, ChevronLeft, ChevronRight } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { StatusBadge } from "@/components/shared/status-badge"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { useCurrentUser } from "@/hooks/use-current-user"

const currency = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v)

export default function MyCashAdvancesPage() {
  const { user } = useCurrentUser()
  const [page, setPage] = useState(1)
  const pageSize = 10

  const { data, isLoading } = useQuery({
    queryKey: ["self-service-cash-advances", page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
      })
      const res = await fetch(`/api/cash-advances?${params}`)
      if (!res.ok) throw new Error("Failed to fetch cash advances")
      return res.json()
    },
    enabled: !!user?.employeeId,
  })

  const advances = data?.data || []
  const total = data?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  const totalRequested = advances.reduce(
    (sum: number, a: any) => sum + Number(a.requestedAmount || 0),
    0
  )
  const totalOutstanding = advances
    .filter((a: any) => ["APPROVED", "PARTIALLY_PAID"].includes(a.status))
    .reduce((sum: number, a: any) => sum + Number(a.remainingBalance || 0), 0)
  const pendingCount = advances.filter((a: any) => a.status === "PENDING").length

  if (isLoading) return <PageSkeleton />

  if (!user?.employeeId) {
    return (
      <div className="space-y-6">
        <PageHeader title="My Cash Advances" description="View your cash advance records" />
        <Card>
          <CardContent className="py-12 text-center">
            <Banknote className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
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
      <PageHeader title="My Cash Advances" description="View your cash advance records" />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Total Requested</p>
            <p className="text-2xl font-bold">{currency(totalRequested)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Total Outstanding</p>
            <p className="text-2xl font-bold text-amber-600">{currency(totalOutstanding)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Pending Count</p>
            <p className="text-2xl font-bold">{pendingCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Cash Advances Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Requested Amount</TableHead>
              <TableHead className="text-right">Approved Amount</TableHead>
              <TableHead className="text-right">Remaining Balance</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {advances.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  No cash advances found
                </TableCell>
              </TableRow>
            ) : (
              advances.map((a: any) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium text-sm">
                    {format(new Date(a.createdAt), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell className="text-right text-sm">
                    {currency(Number(a.requestedAmount || 0))}
                  </TableCell>
                  <TableCell className="text-right text-sm">
                    {a.approvedAmount != null ? currency(Number(a.approvedAmount)) : "-"}
                  </TableCell>
                  <TableCell className="text-right text-sm">
                    {currency(Number(a.remainingBalance || 0))}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={a.status} />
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
