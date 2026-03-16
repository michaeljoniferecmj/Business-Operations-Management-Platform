import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { z } from "zod"

const updateAttendanceSchema = z.object({
  timeIn: z.coerce.date().optional(),
  timeOut: z.coerce.date().optional(),
  status: z.enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY", "ON_LEAVE"]).optional(),
  reason: z.string().min(1, "Reason is required for attendance adjustments"),
})

function calculateLateMinutes(timeIn: Date): number {
  const shiftStartHour = 9
  const shiftStartMinute = 0
  const inHour = timeIn.getHours()
  const inMinute = timeIn.getMinutes()

  const shiftStartTotalMinutes = shiftStartHour * 60 + shiftStartMinute
  const timeInTotalMinutes = inHour * 60 + inMinute

  if (timeInTotalMinutes > shiftStartTotalMinutes) {
    return timeInTotalMinutes - shiftStartTotalMinutes
  }
  return 0
}

function calculateUndertimeMinutes(timeOut: Date): number {
  const shiftEndHour = 18
  const shiftEndMinute = 0
  const outHour = timeOut.getHours()
  const outMinute = timeOut.getMinutes()

  const shiftEndTotalMinutes = shiftEndHour * 60 + shiftEndMinute
  const timeOutTotalMinutes = outHour * 60 + outMinute

  if (timeOutTotalMinutes < shiftEndTotalMinutes) {
    return shiftEndTotalMinutes - timeOutTotalMinutes
  }
  return 0
}

type RouteParams = { params: Promise<{ id: string }> }

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("attendance:edit")
    const { id } = await params
    const body = await req.json()
    const validated = updateAttendanceSchema.parse(body)

    const existing = await prisma.attendanceRecord.findUnique({
      where: { id },
      include: {
        employee: {
          select: { firstName: true, lastName: true, employeeCode: true },
        },
      },
    })

    if (!existing) {
      return errorResponse("Attendance record not found", 404)
    }

    // Recalculate late/undertime based on updated or existing times
    const effectiveTimeIn = validated.timeIn || existing.timeIn
    const effectiveTimeOut = validated.timeOut || existing.timeOut

    let lateMinutes = existing.lateMinutes
    let undertimeMinutes = existing.undertimeMinutes

    if (validated.timeIn !== undefined || effectiveTimeIn) {
      lateMinutes = effectiveTimeIn ? calculateLateMinutes(effectiveTimeIn) : 0
    }

    if (validated.timeOut !== undefined || effectiveTimeOut) {
      undertimeMinutes = effectiveTimeOut
        ? calculateUndertimeMinutes(effectiveTimeOut)
        : 0
    }

    const updateData: any = {
      reason: validated.reason,
      lateMinutes,
      undertimeMinutes,
    }

    if (validated.timeIn !== undefined) {
      updateData.timeIn = validated.timeIn
    }
    if (validated.timeOut !== undefined) {
      updateData.timeOut = validated.timeOut
    }
    if (validated.status !== undefined) {
      updateData.status = validated.status
    }

    const record = await prisma.attendanceRecord.update({
      where: { id },
      data: updateData,
      include: {
        employee: {
          select: { firstName: true, lastName: true, employeeCode: true },
        },
      },
    })

    // Audit log with old and new values
    const oldValues: any = {}
    const newValues: any = {}

    if (validated.timeIn !== undefined) {
      oldValues.timeIn = existing.timeIn
      newValues.timeIn = validated.timeIn
    }
    if (validated.timeOut !== undefined) {
      oldValues.timeOut = existing.timeOut
      newValues.timeOut = validated.timeOut
    }
    if (validated.status !== undefined) {
      oldValues.status = existing.status
      newValues.status = validated.status
    }
    oldValues.lateMinutes = existing.lateMinutes
    newValues.lateMinutes = lateMinutes
    oldValues.undertimeMinutes = existing.undertimeMinutes
    newValues.undertimeMinutes = undertimeMinutes

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "UPDATE",
        module: "attendance",
        targetId: id,
        details: {
          employeeId: existing.employeeId,
          employeeName: `${existing.employee.firstName} ${existing.employee.lastName}`,
          reason: validated.reason,
          oldValues,
          newValues,
        },
      },
    })

    return jsonResponse({ data: record })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
