"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import Link from "next/link"
import { format } from "date-fns"
import {
  ArrowLeft, Package, TrendingUp, TrendingDown, RefreshCw,
  Loader2, AlertTriangle,
} from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"

const currency = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v)

const movementSchema = z.object({
  quantity: z.coerce.number().int().positive("Quantity must be positive"),
  reason: z.string().optional(),
})

type MovementForm = z.infer<typeof movementSchema>

const movementTypeStyles: Record<string, string> = {
  STOCK_IN: "bg-green-100 text-green-800",
  STOCK_OUT: "bg-red-100 text-red-800",
  ADJUSTMENT: "bg-yellow-100 text-yellow-800",
}

export default function InventoryDetailPage() {
  const { id } = useParams()
  const router = useRouter()
  const queryClient = useQueryClient()
  const [movementType, setMovementType] = useState<string | null>(null)

  const { data: itemData, isLoading } = useQuery({
    queryKey: ["inventory", id],
    queryFn: async () => {
      const res = await fetch(`/api/inventory/${id}`)
      if (!res.ok) throw new Error("Failed to fetch item")
      return res.json()
    },
  })

  const { data: movementsData } = useQuery({
    queryKey: ["inventory-movements", id],
    queryFn: async () => {
      const res = await fetch(`/api/inventory/movements?itemId=${id}&pageSize=50`)
      if (!res.ok) throw new Error("Failed to fetch movements")
      return res.json()
    },
  })

  const item = itemData?.data || itemData
  const movements = movementsData?.data || []

  const { register, handleSubmit, reset, formState: { errors } } = useForm<MovementForm>({
    resolver: zodResolver(movementSchema) as any,
  })

  const movementMutation = useMutation({
    mutationFn: async (data: MovementForm & { type: string }) => {
      const res = await fetch("/api/inventory/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: id,
          type: data.type,
          quantity: data.quantity,
          reason: data.reason || undefined,
          performedById: undefined, // Will use session on server
        }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to create movement")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Stock updated successfully")
      queryClient.invalidateQueries({ queryKey: ["inventory", id] })
      queryClient.invalidateQueries({ queryKey: ["inventory-movements", id] })
      setMovementType(null)
      reset()
    },
    onError: (err: Error) => toast.error(err.message),
  })

  function onMovementSubmit(data: MovementForm) {
    if (!movementType) return
    movementMutation.mutate({ ...data, type: movementType })
  }

  if (isLoading) {
    return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading...</div>
  }

  if (!item) {
    return <div className="flex items-center justify-center py-20 text-muted-foreground">Item not found</div>
  }

  const isLow = item.currentStock <= item.reorderThreshold

  return (
    <div className="space-y-6">
      <PageHeader title={item.name} description={`${item.itemCode} · ${item.category}`}>
        <Button variant="outline" render={<Link href="/inventory" />}>
          <ArrowLeft className="h-4 w-4" data-icon="inline-start" />
          Back
        </Button>
      </PageHeader>

      {/* Item Details */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Current Stock</p>
            <p className={`text-3xl font-bold ${isLow ? "text-red-600" : ""}`}>
              {isLow && <AlertTriangle className="inline h-5 w-5 mr-1" />}
              {item.currentStock} <span className="text-lg font-normal text-muted-foreground">{item.unit}</span>
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Reorder at: {item.reorderThreshold}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Cost Price</p>
            <p className="text-2xl font-bold">{currency(Number(item.costPrice))}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Selling Price</p>
            <p className="text-2xl font-bold">{currency(Number(item.sellingPrice))}</p>
          </CardContent>
        </Card>
      </div>

      {/* Stock Actions */}
      <div className="flex gap-3">
        <Button onClick={() => { setMovementType("STOCK_IN"); reset() }}>
          <TrendingUp className="h-4 w-4" data-icon="inline-start" />
          Stock In
        </Button>
        <Button variant="outline" onClick={() => { setMovementType("STOCK_OUT"); reset() }}>
          <TrendingDown className="h-4 w-4" data-icon="inline-start" />
          Stock Out
        </Button>
        <Button variant="secondary" onClick={() => { setMovementType("ADJUSTMENT"); reset() }}>
          <RefreshCw className="h-4 w-4" data-icon="inline-start" />
          Adjust
        </Button>
      </div>

      {/* Movement Dialog */}
      <Dialog open={!!movementType} onOpenChange={(open) => { if (!open) setMovementType(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {movementType === "STOCK_IN" ? "Stock In" : movementType === "STOCK_OUT" ? "Stock Out" : "Adjust Stock"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onMovementSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity</Label>
              <Input id="quantity" type="number" min="1" {...register("quantity")} />
              {errors.quantity && <p className="text-xs text-destructive">{errors.quantity.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="reason">
                Reason {movementType === "ADJUSTMENT" && <span className="text-destructive">*</span>}
              </Label>
              <Textarea id="reason" rows={3} {...register("reason")} />
              {errors.reason && <p className="text-xs text-destructive">{errors.reason.message}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setMovementType(null)}>Cancel</Button>
              <Button type="submit" disabled={movementMutation.isPending}>
                {movementMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Movement History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Stock Movement History</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Balance After</TableHead>
                <TableHead className="hidden md:table-cell">Reason</TableHead>
                <TableHead className="hidden md:table-cell">By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movements.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No stock movements recorded
                  </TableCell>
                </TableRow>
              ) : (
                movements.map((m: any) => (
                  <TableRow key={m.id}>
                    <TableCell className="text-sm">
                      {format(new Date(m.createdAt), "MMM d, yyyy HH:mm")}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={movementTypeStyles[m.type] || ""}>
                        {m.type.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {m.type === "STOCK_OUT" ? `-${m.quantity}` : `+${m.quantity}`}
                    </TableCell>
                    <TableCell>{m.balanceAfter}</TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {m.reason || "—"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm">
                      {m.performedBy ? `${m.performedBy.firstName} ${m.performedBy.lastName}` : "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
