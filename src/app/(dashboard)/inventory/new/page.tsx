"use client"

import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"
import Link from "next/link"
import { ArrowLeft, Loader2 } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card } from "@/components/ui/card"

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  category: z.string().min(1, "Category is required"),
  unit: z.string().min(1, "Unit is required"),
  currentStock: z.coerce.number().int().min(0, "Cannot be negative"),
  reorderThreshold: z.coerce.number().int().min(0, "Cannot be negative"),
  costPrice: z.coerce.number().positive("Must be positive"),
  sellingPrice: z.coerce.number().positive("Must be positive"),
})

type FormValues = z.infer<typeof schema>

export default function NewInventoryItemPage() {
  const router = useRouter()
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      name: "", description: "", category: "", unit: "",
      currentStock: 0, reorderThreshold: 10, costPrice: undefined as any, sellingPrice: undefined as any,
    },
  })

  const mutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to create item")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Inventory item created")
      router.push("/inventory")
    },
    onError: (err: Error) => toast.error(err.message),
  })

  return (
    <div className="space-y-6">
      <PageHeader title="Add Inventory Item">
        <Button variant="outline" render={<Link href="/inventory" />}>
          <ArrowLeft className="h-4 w-4" data-icon="inline-start" />
          Back
        </Button>
      </PageHeader>

      <Card className="p-6">
        <form onSubmit={handleSubmit((data) => mutation.mutate(data))} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input id="name" {...register("name")} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Category *</Label>
              <Input id="category" placeholder="e.g. Office Supplies" {...register("category")} />
              {errors.category && <p className="text-xs text-destructive">{errors.category.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="unit">Unit *</Label>
              <Input id="unit" placeholder="e.g. piece, ream, box" {...register("unit")} />
              {errors.unit && <p className="text-xs text-destructive">{errors.unit.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="currentStock">Initial Stock</Label>
              <Input id="currentStock" type="number" {...register("currentStock")} />
              {errors.currentStock && <p className="text-xs text-destructive">{errors.currentStock.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="reorderThreshold">Reorder Threshold</Label>
              <Input id="reorderThreshold" type="number" {...register("reorderThreshold")} />
              {errors.reorderThreshold && <p className="text-xs text-destructive">{errors.reorderThreshold.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="costPrice">Cost Price *</Label>
              <Input id="costPrice" type="number" step="0.01" {...register("costPrice")} />
              {errors.costPrice && <p className="text-xs text-destructive">{errors.costPrice.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="sellingPrice">Selling Price *</Label>
              <Input id="sellingPrice" type="number" step="0.01" {...register("sellingPrice")} />
              {errors.sellingPrice && <p className="text-xs text-destructive">{errors.sellingPrice.message}</p>}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" rows={3} {...register("description")} />
            </div>
          </div>
          <div className="flex justify-end gap-3 border-t pt-4">
            <Button type="button" variant="outline" onClick={() => router.push("/inventory")}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {mutation.isPending ? "Creating..." : "Create Item"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
