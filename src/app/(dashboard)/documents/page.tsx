"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { usePermissions } from "@/hooks/use-permissions"
import { PageHeader } from "@/components/layout/page-header"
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
import { Badge } from "@/components/ui/badge"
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
} from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { FileText, Trash2, Download, AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react"
import { format, differenceInDays } from "date-fns"

const CATEGORIES = [
  { value: "ID", label: "ID" },
  { value: "CERTIFICATE", label: "Certificate" },
  { value: "CONTRACT", label: "Contract" },
  { value: "RESUME", label: "Resume" },
  { value: "COMPLIANCE", label: "Compliance" },
  { value: "SUPPORTING", label: "Supporting" },
  { value: "CUSTOM", label: "Custom" },
]

const categoryColors: Record<string, string> = {
  ID: "bg-blue-100 text-blue-800",
  CERTIFICATE: "bg-purple-100 text-purple-800",
  CONTRACT: "bg-green-100 text-green-800",
  RESUME: "bg-gray-100 text-gray-800",
  COMPLIANCE: "bg-orange-100 text-orange-800",
  SUPPORTING: "bg-cyan-100 text-cyan-800",
  CUSTOM: "bg-pink-100 text-pink-800",
}

export default function DocumentsPage() {
  const { can } = usePermissions()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("")
  const [showExpiring, setShowExpiring] = useState(false)
  const [deleteDoc, setDeleteDoc] = useState<any>(null)
  const pageSize = 10

  const { data, isLoading } = useQuery({
    queryKey: ["documents", page, search, category, showExpiring],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
      })
      if (search) params.set("search", search)
      if (category) params.set("category", category)
      if (showExpiring) params.set("expiring", "true")

      const res = await fetch(`/api/documents?${params}`)
      if (!res.ok) throw new Error("Failed to fetch documents")
      return res.json()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/documents/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete document")
      return res.json()
    },
    onSuccess: () => {
      toast.success("Document deleted")
      queryClient.invalidateQueries({ queryKey: ["documents"] })
      setDeleteDoc(null)
    },
    onError: () => {
      toast.error("Failed to delete document")
    },
  })

  const documents = data?.data || []
  const total = data?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  function isExpiringSoon(expiryDate: string | null) {
    if (!expiryDate) return false
    const days = differenceInDays(new Date(expiryDate), new Date())
    return days >= 0 && days <= 30
  }

  function isExpired(expiryDate: string | null) {
    if (!expiryDate) return false
    return differenceInDays(new Date(expiryDate), new Date()) < 0
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents"
        description="All employee documents across the organization"
      />

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Input
          placeholder="Search by title..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          className="sm:max-w-xs"
        />
        <Select
          value={category}
          onValueChange={(val) => {
            setCategory(val === "all" || val === null ? "" : val)
            setPage(1)
          }}
        >
          <SelectTrigger className="sm:w-[180px]">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map((cat) => (
              <SelectItem key={cat.value} value={cat.value}>
                {cat.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="expiring"
            checked={showExpiring}
            onCheckedChange={(checked) => {
              setShowExpiring(checked as boolean)
              setPage(1)
            }}
          />
          <label htmlFor="expiring" className="text-sm font-medium cursor-pointer">
            Expiring within 30 days
          </label>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Employee</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Issue Date</TableHead>
              <TableHead>Expiry Date</TableHead>
              <TableHead>Status</TableHead>
              {can("documents:delete") && <TableHead className="w-[100px]">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  Loading...
                </TableCell>
              </TableRow>
            ) : documents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  <FileText className="mx-auto h-8 w-8 mb-2 opacity-50" />
                  No documents found
                </TableCell>
              </TableRow>
            ) : (
              documents.map((doc: any) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">{doc.title}</TableCell>
                  <TableCell>
                    <span className="text-muted-foreground text-xs">{doc.employee?.employeeCode}</span>
                    <br />
                    {doc.employee?.firstName} {doc.employee?.lastName}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className={categoryColors[doc.category] || ""}>
                      {doc.category}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {doc.issueDate ? format(new Date(doc.issueDate), "MMM d, yyyy") : "—"}
                  </TableCell>
                  <TableCell>
                    {doc.expiryDate ? format(new Date(doc.expiryDate), "MMM d, yyyy") : "—"}
                  </TableCell>
                  <TableCell>
                    {isExpired(doc.expiryDate) ? (
                      <Badge variant="destructive">Expired</Badge>
                    ) : isExpiringSoon(doc.expiryDate) ? (
                      <Badge className="bg-yellow-100 text-yellow-800">
                        <AlertTriangle className="h-3 w-3 mr-1" />
                        Expiring Soon
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Valid</Badge>
                    )}
                  </TableCell>
                  {can("documents:delete") && (
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          render={<a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" />}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteDoc(doc)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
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
            Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} documents
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page - 1)}
              disabled={page <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page + 1)}
              disabled={page >= totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteDoc} onOpenChange={() => setDeleteDoc(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Document</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{deleteDoc?.title}&quot;? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDoc(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteDoc && deleteMutation.mutate(deleteDoc.id)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
