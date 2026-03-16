"use client"

import { useMemo } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery } from "@tanstack/react-query"
import { ArrowLeft, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Card } from "@/components/ui/card"

// -------------------------------------------------------------------
// Schema
// -------------------------------------------------------------------

const saleFormSchema = z.object({
  date: z.string().min(1, "Date is required"),
  employeeId: z.string().min(1, "Employee is required"),
  productName: z.string().min(1, "Product name is required"),
  quantity: z.coerce
    .number({ error: "Must be a number" })
    .int("Quantity must be a whole number")
    .positive("Quantity must be positive"),
  unitPrice: z.coerce
    .number({ error: "Must be a number" })
    .positive("Unit price must be positive"),
})

type SaleFormValues = z.infer<typeof saleFormSchema>

// -------------------------------------------------------------------
// Types
// -------------------------------------------------------------------

interface Employee {
  id: string
  firstName: string
  lastName: string
  employeeCode: string
  employmentStatus: string
}

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

const formatCurrency = (num: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    num
  )

// -------------------------------------------------------------------
// Data-fetching
// -------------------------------------------------------------------

async function fetchEmployees(): Promise<Employee[]> {
  const res = await fetch("/api/employees?pageSize=200&status=ACTIVE")
  if (!res.ok) return []
  const json = await res.json()
  return json.data ?? []
}

async function createSale(data: SaleFormValues) {
  const res = await fetch("/api/sales", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      date: new Date(data.date).toISOString(),
      employeeId: data.employeeId,
      productName: data.productName,
      quantity: data.quantity,
      unitPrice: data.unitPrice,
    }),
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || "Failed to record sale")
  }

  return res.json()
}

// -------------------------------------------------------------------
// Page component
// -------------------------------------------------------------------

export default function NewSalePage() {
  const router = useRouter()

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SaleFormValues>({
    resolver: zodResolver(saleFormSchema) as any,
    defaultValues: {
      date: new Date().toISOString().split("T")[0],
      employeeId: "",
      productName: "",
      quantity: undefined as unknown as number,
      unitPrice: undefined as unknown as number,
    },
  })

  const employeeId = watch("employeeId")
  const quantity = watch("quantity")
  const unitPrice = watch("unitPrice")

  const calculatedTotal = useMemo(() => {
    const q = Number(quantity)
    const u = Number(unitPrice)
    if (q > 0 && u > 0) return q * u
    return 0
  }, [quantity, unitPrice])

  const employeesQuery = useQuery({
    queryKey: ["employees-active"],
    queryFn: fetchEmployees,
  })

  const employees = employeesQuery.data ?? []

  const mutation = useMutation({
    mutationFn: createSale,
    onSuccess: () => {
      toast.success("Sale recorded successfully")
      router.push("/sales")
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  function onSubmit(data: SaleFormValues) {
    mutation.mutate(data)
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Record Sale" description="Enter a new sale transaction">
        <Button variant="outline" render={<Link href="/sales" />}>
          <ArrowLeft className="size-4" data-icon="inline-start" />
          Back to Sales
        </Button>
      </PageHeader>

      <Card className="p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* Sale Details */}
          <div>
            <h3 className="mb-4 text-base font-medium">Sale Details</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Date */}
              <div className="space-y-2">
                <Label htmlFor="date">
                  Date <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="date"
                  type="date"
                  {...register("date")}
                  aria-invalid={!!errors.date}
                />
                {errors.date && (
                  <p className="text-xs text-destructive">
                    {errors.date.message}
                  </p>
                )}
              </div>

              {/* Employee */}
              <div className="space-y-2">
                <Label>
                  Employee <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={employeeId}
                  onValueChange={(val) =>
                    setValue("employeeId", val ?? "", { shouldValidate: true })
                  }
                >
                  <SelectTrigger
                    className="w-full"
                    aria-invalid={!!errors.employeeId}
                  >
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.firstName} {emp.lastName} ({emp.employeeCode})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.employeeId && (
                  <p className="text-xs text-destructive">
                    {errors.employeeId.message}
                  </p>
                )}
              </div>

              {/* Product Name */}
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="productName">
                  Product Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="productName"
                  placeholder="e.g. Widget Pro 500"
                  {...register("productName")}
                  aria-invalid={!!errors.productName}
                />
                {errors.productName && (
                  <p className="text-xs text-destructive">
                    {errors.productName.message}
                  </p>
                )}
              </div>

              {/* Quantity */}
              <div className="space-y-2">
                <Label htmlFor="quantity">
                  Quantity <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="quantity"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="e.g. 10"
                  {...register("quantity")}
                  aria-invalid={!!errors.quantity}
                />
                {errors.quantity && (
                  <p className="text-xs text-destructive">
                    {errors.quantity.message}
                  </p>
                )}
              </div>

              {/* Unit Price */}
              <div className="space-y-2">
                <Label htmlFor="unitPrice">
                  Unit Price <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="unitPrice"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="e.g. 25.00"
                  {...register("unitPrice")}
                  aria-invalid={!!errors.unitPrice}
                />
                {errors.unitPrice && (
                  <p className="text-xs text-destructive">
                    {errors.unitPrice.message}
                  </p>
                )}
              </div>

              {/* Calculated Total (read-only) */}
              <div className="space-y-2 sm:col-span-2">
                <Label>Total Amount</Label>
                <div className="flex h-8 items-center rounded-lg border border-input bg-muted/30 px-2.5 text-sm font-medium">
                  {calculatedTotal > 0
                    ? formatCurrency(calculatedTotal)
                    : "--"}
                </div>
                <p className="text-xs text-muted-foreground">
                  Auto-calculated from quantity and unit price
                </p>
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 border-t pt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/sales")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              {mutation.isPending ? "Saving..." : "Record Sale"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
