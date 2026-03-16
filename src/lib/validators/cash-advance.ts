import { z } from "zod"

export const createCashAdvanceSchema = z.object({
  employeeId: z.string().min(1, "Employee is required"),
  requestedAmount: z.coerce
    .number({ error: "Requested amount must be a number" })
    .positive("Requested amount must be greater than zero"),
  reason: z
    .string()
    .max(500, "Reason must be 500 characters or fewer")
    .optional(),
})

export type CreateCashAdvanceInput = z.infer<typeof createCashAdvanceSchema>

export const approveCashAdvanceSchema = z.object({
  action: z.enum(["approve", "reject"], {
    error: "Action must be approve or reject",
  }),
  approvedAmount: z.coerce
    .number({ error: "Approved amount must be a number" })
    .positive("Approved amount must be greater than zero")
    .optional(),
})

export type ApproveCashAdvanceInput = z.infer<typeof approveCashAdvanceSchema>

export const disburseCashAdvanceSchema = z.object({
  action: z.literal("disburse"),
  releasedAmount: z.coerce
    .number({ error: "Released amount must be a number" })
    .positive("Released amount must be greater than zero"),
})

export type DisburseCashAdvanceInput = z.infer<typeof disburseCashAdvanceSchema>

export const addCashAdvancePaymentSchema = z.object({
  amount: z.coerce
    .number({ error: "Payment amount must be a number" })
    .positive("Payment amount must be greater than zero"),
  notes: z
    .string()
    .max(500, "Notes must be 500 characters or fewer")
    .optional(),
})

export type AddCashAdvancePaymentInput = z.infer<typeof addCashAdvancePaymentSchema>
