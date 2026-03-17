import { z } from "zod"

export const createWorkflowSchema = z.object({
  name: z
    .string()
    .min(1, "Workflow name is required")
    .max(100, "Workflow name must be 100 characters or fewer"),
  description: z
    .string()
    .max(500, "Description must be 500 characters or fewer")
    .optional(),
  triggerType: z.enum(
    [
      "DAILY_SCHEDULE",
      "LOW_STOCK",
      "ATTENDANCE_MISSING",
      "PAYROLL_DUE",
      "DOCUMENT_EXPIRING",
      "LEAVE_REQUESTED",
    ],
    { error: "Invalid trigger type" }
  ),
  conditions: z.array(
    z.object({
      field: z.string().min(1, "Condition field is required"),
      operator: z.enum(["equals", "less_than", "greater_than", "contains"], {
        error: "Invalid operator",
      }),
      value: z.string().min(1, "Condition value is required"),
    })
  ),
  actions: z
    .array(
      z.object({
        type: z.enum(["log", "email_notify", "in_app_alert"], {
          error: "Invalid action type",
        }),
        params: z.record(z.string(), z.any()).optional(),
      })
    )
    .min(1, "At least one action is required"),
  branchId: z.string().optional(),
  isActive: z.boolean().optional(),
})

export type CreateWorkflowInput = z.infer<typeof createWorkflowSchema>

export const updateWorkflowSchema = z.object({
  name: z
    .string()
    .min(1, "Workflow name is required")
    .max(100, "Workflow name must be 100 characters or fewer")
    .optional(),
  description: z
    .string()
    .max(500, "Description must be 500 characters or fewer")
    .optional(),
  triggerType: z
    .enum(
      [
        "DAILY_SCHEDULE",
        "LOW_STOCK",
        "ATTENDANCE_MISSING",
        "PAYROLL_DUE",
        "DOCUMENT_EXPIRING",
        "LEAVE_REQUESTED",
      ],
      { error: "Invalid trigger type" }
    )
    .optional(),
  conditions: z
    .array(
      z.object({
        field: z.string().min(1, "Condition field is required"),
        operator: z.enum(["equals", "less_than", "greater_than", "contains"], {
          error: "Invalid operator",
        }),
        value: z.string().min(1, "Condition value is required"),
      })
    )
    .optional(),
  actions: z
    .array(
      z.object({
        type: z.enum(["log", "email_notify", "in_app_alert"], {
          error: "Invalid action type",
        }),
        params: z.record(z.string(), z.any()).optional(),
      })
    )
    .min(1, "At least one action is required")
    .optional(),
  branchId: z.string().optional(),
  isActive: z.boolean().optional(),
})

export type UpdateWorkflowInput = z.infer<typeof updateWorkflowSchema>
