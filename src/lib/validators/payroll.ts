import { z } from "zod"

export const createPayrollPeriodSchema = z.object({
  name: z
    .string()
    .min(1, "Period name is required")
    .max(100, "Period name must be 100 characters or fewer"),
  startDate: z.coerce.date({ error: "Please provide a valid start date" }),
  endDate: z.coerce.date({ error: "Please provide a valid end date" }),
  notes: z
    .string()
    .max(500, "Notes must be 500 characters or fewer")
    .optional(),
}).refine((data) => data.endDate > data.startDate, {
  message: "End date must be after start date",
  path: ["endDate"],
})

export type CreatePayrollPeriodInput = z.infer<typeof createPayrollPeriodSchema>

export const updatePayrollPeriodSchema = z.object({
  status: z.enum(["PROCESSING", "APPROVED", "PAID"], {
    error: "Invalid status transition",
  }),
})

export type UpdatePayrollPeriodInput = z.infer<typeof updatePayrollPeriodSchema>

export const adjustPayrollRecordSchema = z.object({
  allowances: z.coerce
    .number({ error: "Allowances must be a number" })
    .min(0, "Allowances cannot be negative")
    .optional(),
  otherDeductions: z.coerce
    .number({ error: "Other deductions must be a number" })
    .min(0, "Other deductions cannot be negative")
    .optional(),
  overtimeHours: z.coerce
    .number({ error: "Overtime hours must be a number" })
    .min(0, "Overtime hours cannot be negative")
    .optional(),
  notes: z.string().max(500).optional(),
})

export type AdjustPayrollRecordInput = z.infer<typeof adjustPayrollRecordSchema>
