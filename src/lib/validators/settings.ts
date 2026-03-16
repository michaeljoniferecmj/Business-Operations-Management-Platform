import { z } from "zod"

// ─── Time Format Regex ───────────────────────────────────
// Matches HH:mm in 24-hour format (00:00 to 23:59)
const timeFormatRegex = /^([01]\d|2[0-3]):[0-5]\d$/

// ─── Update Settings ─────────────────────────────────────
export const updateSettingsSchema = z.object({
  companyName: z
    .string()
    .min(1, "Company name cannot be empty")
    .max(200, "Company name must be 200 characters or fewer")
    .optional(),
  shiftStartTime: z
    .string()
    .regex(timeFormatRegex, "Shift start time must be in HH:mm format (e.g. 08:00)")
    .optional(),
  shiftEndTime: z
    .string()
    .regex(timeFormatRegex, "Shift end time must be in HH:mm format (e.g. 17:00)")
    .optional(),
})

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>
