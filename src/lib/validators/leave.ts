import { z } from "zod"

export const createLeaveRequestSchema = z
  .object({
    leaveType: z.enum(
      ["VACATION", "SICK", "PERSONAL", "MATERNITY", "PATERNITY", "UNPAID", "OTHER"],
      { error: "Please select a valid leave type" }
    ),
    startDate: z.coerce.date({ error: "Please provide a valid start date" }),
    endDate: z.coerce.date({ error: "Please provide a valid end date" }),
    reason: z
      .string()
      .max(500, "Reason must be 500 characters or fewer")
      .optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  })

export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>

export const reviewLeaveRequestSchema = z.object({
  action: z.enum(["approve", "reject"], {
    error: "Action must be approve or reject",
  }),
  reviewNote: z
    .string()
    .max(500, "Review note must be 500 characters or fewer")
    .optional(),
})

export type ReviewLeaveRequestInput = z.infer<typeof reviewLeaveRequestSchema>
