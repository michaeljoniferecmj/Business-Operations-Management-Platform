import { z } from "zod"

// ─── Role Enum ───────────────────────────────────────────
const roleValues = [
  "OWNER",
  "ADMIN",
  "HR",
  "PAYROLL_STAFF",
  "INVENTORY_STAFF",
  "SALES_MANAGER",
  "TEAM_LEAD",
  "EMPLOYEE",
] as const

// ─── Create User ─────────────────────────────────────────
export const createUserSchema = z.object({
  email: z.email("Please enter a valid email address"),
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name must be 100 characters or fewer"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters"),
  role: z.enum(roleValues, {
    error: "Please select a valid role",
  }),
  employeeId: z.string().min(1).optional(),
})

export type CreateUserInput = z.infer<typeof createUserSchema>

// ─── Update User ─────────────────────────────────────────
export const updateUserSchema = z.object({
  name: z
    .string()
    .min(1, "Name cannot be empty")
    .max(100, "Name must be 100 characters or fewer")
    .optional(),
  role: z
    .enum(roleValues, {
      error: "Please select a valid role",
    })
    .optional(),
  isActive: z.boolean({ error: "Active status must be true or false" }).optional(),
  employeeId: z.string().min(1).optional(),
})

export type UpdateUserInput = z.infer<typeof updateUserSchema>
