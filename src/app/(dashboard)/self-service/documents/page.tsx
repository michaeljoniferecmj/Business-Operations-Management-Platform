"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { format, differenceInCalendarDays, parseISO } from "date-fns"
import { FileText, ChevronLeft, ChevronRight } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { useCurrentUser } from "@/hooks/use-current-user"

function getExpiryBadge(expiryDate: string | null) {
  if (!expiryDate) return null

  const today = new Date()
  const expiry = parseISO(expiryDate)
  const daysUntilExpiry = differenceInCalendarDays(expiry, today)

  if (daysUntilExpiry < 0) {
    return <Badge variant="destructive">Expired</Badge>
  }
  if (daysUntilExpiry <= 30) {
    return (
      <Badge variant="outline" className="border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400">
        Expiring in {daysUntilExpiry} day{daysUntilExpiry !== 1 ? "s" : ""}
      </Badge>
    )
  }
  return null
}

export default function MyDocumentsPage() {
  const { user } = useCurrentUser()
  const [page, setPage] = useState(1)
  const pageSize = 20

  const { data, isLoading } = useQuery({
    queryKey: ["self-service-documents", page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
      })
      const res = await fetch(`/api/self-service/documents?${params}`)
      if (!res.ok) throw new Error("Failed to fetch documents")
      return res.json()
    },
    enabled: !!user?.employeeId,
  })

  const documents = data?.data || []
  const total = data?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  if (isLoading) return <PageSkeleton />

  if (!user?.employeeId) {
    return (
      <div className="space-y-6">
        <PageHeader title="My Documents" description="View your employee documents and certificates" />
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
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
      <PageHeader title="My Documents" description="View your employee documents and certificates" />

      {/* Documents Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Issue Date</TableHead>
              <TableHead>Expiry Date</TableHead>
              <TableHead>Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  No documents found
                </TableCell>
              </TableRow>
            ) : (
              documents.map((doc: any) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">{doc.title}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{doc.category}</Badge>
                  </TableCell>
                  <TableCell className="text-sm">
                    {doc.issueDate ? format(new Date(doc.issueDate), "MMM d, yyyy") : "-"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-sm">
                        {doc.expiryDate ? format(new Date(doc.expiryDate), "MMM d, yyyy") : "-"}
                      </span>
                      {getExpiryBadge(doc.expiryDate)}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">
                    {doc.notes || "-"}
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
