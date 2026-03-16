import { z } from "zod"

const kpiPeriodTypeValues = ["WEEKLY", "MONTHLY", "QUARTERLY", "ANNUAL"] as const

export const createKpiDefinitionSchema = z.object({
  name: z
    .string()
    .min(1, "KPI name is required")
    .max(100, "KPI name must be 100 characters or fewer"),
  description: z
    .string()
    .max(500, "Description must be 500 characters or fewer")
    .optional(),
  unit: z
    .string()
    .min(1, "Unit is required")
    .max(50, "Unit must be 50 characters or fewer"),
  targetType: z.enum(["HIGHER_IS_BETTER", "LOWER_IS_BETTER", "EXACT"], {
    error: "Please select a valid target type",
  }),
})

export type CreateKpiDefinitionInput = z.infer<typeof createKpiDefinitionSchema>

export const updateKpiDefinitionSchema = createKpiDefinitionSchema.partial().extend({
  isActive: z.boolean().optional(),
})

export type UpdateKpiDefinitionInput = z.infer<typeof updateKpiDefinitionSchema>

export const createKpiRecordSchema = z.object({
  definitionId: z.string().min(1, "KPI definition is required"),
  employeeId: z.string().min(1, "Employee is required"),
  periodType: z.enum(kpiPeriodTypeValues, {
    error: "Please select a valid period type",
  }),
  periodStart: z.coerce.date({ error: "Please provide a valid period start date" }),
  periodEnd: z.coerce.date({ error: "Please provide a valid period end date" }),
  targetValue: z.coerce
    .number({ error: "Target value must be a number" })
    .min(0, "Target value cannot be negative"),
  actualValue: z.coerce
    .number({ error: "Actual value must be a number" })
    .min(0, "Actual value cannot be negative"),
})

export type CreateKpiRecordInput = z.infer<typeof createKpiRecordSchema>

export const bulkCreateKpiRecordSchema = z.object({
  records: z.array(createKpiRecordSchema).min(1, "At least one record is required"),
})

export type BulkCreateKpiRecordInput = z.infer<typeof bulkCreateKpiRecordSchema>
