import { z } from "zod"

// ─── Create Sale ─────────────────────────────────────────
export const createSaleSchema = z.object({
  date: z.coerce.date({ error: "Please provide a valid sale date" }),
  employeeId: z.string().min(1, "Employee is required"),
  productName: z
    .string()
    .min(1, "Product name is required")
    .max(200, "Product name must be 200 characters or fewer"),
  quantity: z.coerce
    .number({ error: "Quantity must be a number" })
    .int("Quantity must be a whole number")
    .positive("Quantity must be at least 1"),
  unitPrice: z.coerce
    .number({ error: "Unit price must be a number" })
    .positive("Unit price must be greater than zero"),
})

export type CreateSaleInput = z.infer<typeof createSaleSchema>
