import { z } from "zod"

// ─── Document Category Enum ──────────────────────────────
const documentCategoryValues = [
  "ID",
  "CERTIFICATE",
  "CONTRACT",
  "RESUME",
  "COMPLIANCE",
  "SUPPORTING",
  "CUSTOM",
] as const

// ─── Create Document ─────────────────────────────────────
export const createDocumentSchema = z.object({
  employeeId: z.string().min(1, "Employee is required"),
  title: z
    .string()
    .min(1, "Document title is required")
    .max(200, "Title must be 200 characters or fewer"),
  category: z.enum(documentCategoryValues, {
    error: "Please select a valid document category",
  }),
  issueDate: z.coerce
    .date({ error: "Please provide a valid issue date" })
    .optional(),
  expiryDate: z.coerce
    .date({ error: "Please provide a valid expiry date" })
    .optional(),
  notes: z
    .string()
    .max(1000, "Notes must be 1000 characters or fewer")
    .optional(),
})

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>
