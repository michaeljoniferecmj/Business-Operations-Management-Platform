import { z } from "zod"

// ─── Stock Movement Type Enum ────────────────────────────
const stockMovementTypeValues = [
  "STOCK_IN",
  "STOCK_OUT",
  "ADJUSTMENT",
] as const

// ─── Create Inventory Item ───────────────────────────────
export const createInventorySchema = z.object({
  name: z
    .string()
    .min(1, "Item name is required")
    .max(200, "Item name must be 200 characters or fewer"),
  description: z
    .string()
    .max(1000, "Description must be 1000 characters or fewer")
    .optional(),
  category: z
    .string()
    .min(1, "Category is required")
    .max(100, "Category must be 100 characters or fewer"),
  unit: z
    .string()
    .min(1, "Unit of measure is required")
    .max(50, "Unit must be 50 characters or fewer"),
  currentStock: z.coerce
    .number({ error: "Current stock must be a number" })
    .int("Current stock must be a whole number")
    .min(0, "Current stock cannot be negative"),
  reorderThreshold: z.coerce
    .number({ error: "Reorder threshold must be a number" })
    .int("Reorder threshold must be a whole number")
    .min(0, "Reorder threshold cannot be negative"),
  costPrice: z.coerce
    .number({ error: "Cost price must be a number" })
    .positive("Cost price must be greater than zero"),
  sellingPrice: z.coerce
    .number({ error: "Selling price must be a number" })
    .positive("Selling price must be greater than zero"),
})

export type CreateInventoryInput = z.infer<typeof createInventorySchema>

// ─── Update Inventory Item ───────────────────────────────
export const updateInventorySchema = createInventorySchema.partial()

export type UpdateInventoryInput = z.infer<typeof updateInventorySchema>

// ─── Stock Movement ──────────────────────────────────────
// For ADJUSTMENT type, a reason is required so the change is auditable.
export const stockMovementSchema = z
  .object({
    itemId: z.string().min(1, "Inventory item is required"),
    type: z.enum(stockMovementTypeValues, {
      error: "Please select a valid movement type",
    }),
    quantity: z.coerce
      .number({ error: "Quantity must be a number" })
      .int("Quantity must be a whole number")
      .positive("Quantity must be greater than zero"),
    reason: z
      .string()
      .max(500, "Reason must be 500 characters or fewer")
      .optional(),
  })
  .refine(
    (data) => {
      // Reason is required when the movement type is ADJUSTMENT
      if (data.type === "ADJUSTMENT") {
        return !!data.reason && data.reason.trim().length > 0
      }
      return true
    },
    {
      message: "A reason is required for stock adjustments",
      path: ["reason"],
    }
  )

export type StockMovementInput = z.infer<typeof stockMovementSchema>
