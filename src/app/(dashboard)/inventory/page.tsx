"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { usePermissions } from "@/hooks/use-permissions"
import { PageHeader } from "@/components/layout/page-header"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Package, Plus, ChevronLeft, ChevronRight, AlertTriangle, Eye } from "lucide-react"

const currency = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v)

export default function InventoryPage() {
  const { can } = usePermissions()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("")
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const pageSize = 10

  const { data, isLoading } = useQuery({
    queryKey: ["inventory", page, search, category, lowStockOnly],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
      })
      if (search) params.set("search", search)
      if (category) params.set("category", category)
      if (lowStockOnly) params.set("lowStock", "true")
      const res = await fetch(`/api/inventory?${params}`)
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
  })

  const items = data?.data || []
  const total = data?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  return (
    <div className="space-y-6">
      <PageHeader title="Inventory" description="Manage stock items and track movements">
        {can("inventory:create") && (
          <Button render={<Link href="/inventory/new" />}>
            <Plus className="h-4 w-4" data-icon="inline-start" />
            Add Item
          </Button>
        )}
      </PageHeader>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          placeholder="Search by name or code..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          className="sm:max-w-xs"
        />
        <Select value={category} onValueChange={(v) => { setCategory(v === "all" || v === null ? "" : v); setPage(1) }}>
          <SelectTrigger className="sm:w-[180px]">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            <SelectItem value="Office Supplies">Office Supplies</SelectItem>
            <SelectItem value="Products">Products</SelectItem>
            <SelectItem value="Packaging">Packaging</SelectItem>
            <SelectItem value="Equipment">Equipment</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="lowStock"
            checked={lowStockOnly}
            onCheckedChange={(c) => { setLowStockOnly(c as boolean); setPage(1) }}
          />
          <label htmlFor="lowStock" className="text-sm font-medium cursor-pointer">
            Low stock only
          </label>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead className="hidden md:table-cell">Category</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead className="hidden md:table-cell">Reorder At</TableHead>
              <TableHead className="hidden lg:table-cell">Cost</TableHead>
              <TableHead className="hidden lg:table-cell">Sell Price</TableHead>
              <TableHead className="w-[80px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  Loading...
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  <Package className="mx-auto h-8 w-8 mb-2 opacity-50" />
                  No inventory items found
                </TableCell>
              </TableRow>
            ) : (
              items.map((item: any) => {
                const isLow = item.currentStock <= item.reorderThreshold
                return (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-sm">{item.itemCode}</TableCell>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="outline">{item.category}</Badge>
                    </TableCell>
                    <TableCell>
                      <span className={isLow ? "flex items-center gap-1 font-semibold text-red-600" : ""}>
                        {isLow && <AlertTriangle className="h-3 w-3" />}
                        {item.currentStock} {item.unit}
                      </span>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{item.reorderThreshold}</TableCell>
                    <TableCell className="hidden lg:table-cell">{currency(Number(item.costPrice))}</TableCell>
                    <TableCell className="hidden lg:table-cell">{currency(Number(item.sellingPrice))}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon-sm" render={<Link href={`/inventory/${item.id}`} />}>
                        <Eye className="h-4 w-4" />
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
            <Button variant="outline" size="sm" onClick={() => setPage(p => p - 1)} disabled={page <= 1}>
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages}>
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
