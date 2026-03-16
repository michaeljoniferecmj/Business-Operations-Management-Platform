import { z } from "zod"

// ─── Employment Type Enum ─────────────────────────────────
const employmentTypeValues = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
] as const

// ─── Create Employee ──────────────────────────────────────
export const createEmployeeSchema = z.object({
  firstName: z
    .string()
    .min(1, "First name is required")
    .max(100, "First name must be 100 characters or fewer"),
  lastName: z
    .string()
    .min(1, "Last name is required")
    .max(100, "Last name must be 100 characters or fewer"),
  email: z
    .email("Please enter a valid email address")
    .optional(),
  phone: z
    .string()
    .min(1, "Phone number cannot be empty")
    .max(30, "Phone number must be 30 characters or fewer")
    .optional(),
  position: z
    .string()
    .min(1, "Position is required")
    .max(100, "Position must be 100 characters or fewer"),
  department: z
    .string()
    .min(1, "Department is required")
    .max(100, "Department must be 100 characters or fewer"),
  employmentType: z.enum(employmentTypeValues, {
    error: "Please select a valid employment type",
  }),
  hireDate: z.coerce.date({ error: "Please provide a valid hire date" }),
  compensationRate: z.coerce
    .number({ error: "Compensation rate must be a number" })
    .positive("Compensation rate must be greater than zero"),
  address: z
    .string()
    .max(500, "Address must be 500 characters or fewer")
    .optional(),
  emergencyContact: z
    .string()
    .max(200, "Emergency contact must be 200 characters or fewer")
    .optional(),
  notes: z
    .string()
    .max(1000, "Notes must be 1000 characters or fewer")
    .optional(),
})

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>

// ─── Update Employee ──────────────────────────────────────
export const updateEmployeeSchema = createEmployeeSchema.partial()

export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>
