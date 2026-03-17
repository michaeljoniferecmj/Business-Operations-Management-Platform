import { z } from "zod"

export const createBranchSchema = z.object({
  code: z
    .string()
    .max(20, "Code must be 20 characters or fewer")
    .transform((v) => v.toUpperCase().trim())
    .optional(),
  name: z.string().min(1, "Branch name is required").max(100, "Name must be 100 characters or fewer"),
  address: z.string().max(500, "Address must be 500 characters or fewer").optional().or(z.literal("")),
  phone: z.string().max(30, "Phone must be 30 characters or fewer").optional().or(z.literal("")),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  isMain: z.boolean().optional(),
})

export type CreateBranchInput = z.infer<typeof createBranchSchema>

export const updateBranchSchema = z.object({
  code: z
    .string()
    .max(20, "Code must be 20 characters or fewer")
    .transform((v) => v.toUpperCase().trim())
    .optional(),
  name: z.string().min(1, "Branch name is required").max(100, "Name must be 100 characters or fewer").optional(),
  address: z.string().max(500, "Address must be 500 characters or fewer").optional().or(z.literal("")),
  phone: z.string().max(30, "Phone must be 30 characters or fewer").optional().or(z.literal("")),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  isMain: z.boolean().optional(),
  isActive: z.boolean().optional(),
})

export type UpdateBranchInput = z.infer<typeof updateBranchSchema>
