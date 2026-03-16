import { z } from "zod"

// ─── Attendance Status Enum ──────────────────────────────
const attendanceStatusValues = [
  "PRESENT",
  "ABSENT",
  "LATE",
  "HALF_DAY",
  "ON_LEAVE",
] as const

// ─── Create Attendance ───────────────────────────────────
export const createAttendanceSchema = z.object({
  employeeId: z.string().min(1, "Employee is required"),
  date: z.coerce.date({ error: "Please provide a valid date" }),
  timeIn: z.coerce
    .date({ error: "Please provide a valid time-in value" })
    .optional(),
  timeOut: z.coerce
    .date({ error: "Please provide a valid time-out value" })
    .optional(),
  status: z.enum(attendanceStatusValues, {
    error: "Please select a valid attendance status",
  }),
  reason: z
    .string()
    .max(500, "Reason must be 500 characters or fewer")
    .optional(),
})

export type CreateAttendanceInput = z.infer<typeof createAttendanceSchema>

// ─── Update Attendance ───────────────────────────────────
// When adjusting an attendance record the operator must always provide a
// reason so that the change is auditable.
export const updateAttendanceSchema = z.object({
  timeIn: z.coerce
    .date({ error: "Please provide a valid time-in value" })
    .optional(),
  timeOut: z.coerce
    .date({ error: "Please provide a valid time-out value" })
    .optional(),
  status: z
    .enum(attendanceStatusValues, {
      error: "Please select a valid attendance status",
    })
    .optional(),
  reason: z
    .string()
    .min(1, "A reason is required when adjusting attendance")
    .max(500, "Reason must be 500 characters or fewer"),
})

export type UpdateAttendanceInput = z.infer<typeof updateAttendanceSchema>
