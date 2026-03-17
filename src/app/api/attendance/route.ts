import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse, getBranchFilter } from "@/lib/api-utils"
import { z } from "zod"

const createAttendanceSchema = z.object({
  employeeId: z.string().min(1, "Employee ID is required"),
  date: z.coerce.date(),
  timeIn: z.coerce.date().optional(),
  timeOut: z.coerce.date().optional(),
  status: z.enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY", "ON_LEAVE"]),
  isManualEntry: z.boolean().default(true),
  reason: z.string().optional(),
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

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("attendance:view")
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10")
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")
    const employeeId = searchParams.get("employeeId")
    const status = searchParams.get("status")

    const where: any = { ...getBranchFilter(session) }

    if (employeeId) {
      where.employeeId = employeeId
    }

    if (status) {
      where.status = status
    }

    if (dateFrom || dateTo) {
      where.date = {}
      if (dateFrom) {
        where.date.gte = new Date(dateFrom)
      }
      if (dateTo) {
        where.date.lte = new Date(dateTo)
      }
    }

    const [data, total] = await Promise.all([
      prisma.attendanceRecord.findMany({
        where,
        include: {
          employee: {
            select: {
              firstName: true,
              lastName: true,
              employeeCode: true,
            },
          },
        },
        orderBy: { date: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.attendanceRecord.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("attendance:create")
    const body = await req.json()
    const validated = createAttendanceSchema.parse(body)

    // Verify employee exists
    const employee = await prisma.employee.findUnique({
      where: { id: validated.employeeId },
    })
    if (!employee) {
      return errorResponse("Employee not found", 404)
    }

    // Check for duplicate: one record per employee per date
    const dateOnly = new Date(validated.date)
    dateOnly.setHours(0, 0, 0, 0)

    const existing = await prisma.attendanceRecord.findUnique({
      where: {
        employeeId_date: {
          employeeId: validated.employeeId,
          date: dateOnly,
        },
      },
    })

    if (existing) {
      return errorResponse(
        "Attendance record already exists for this employee on this date",
        409
      )
    }

    // Calculate late and undertime minutes
    let lateMinutes = 0
    let undertimeMinutes = 0

    if (validated.timeIn) {
      lateMinutes = calculateLateMinutes(validated.timeIn)
    }

    if (validated.timeOut) {
      undertimeMinutes = calculateUndertimeMinutes(validated.timeOut)
    }

    const record = await prisma.attendanceRecord.create({
      data: {
        employeeId: validated.employeeId,
        date: dateOnly,
        timeIn: validated.timeIn || null,
        timeOut: validated.timeOut || null,
        status: validated.status as any,
        lateMinutes,
        undertimeMinutes,
        isManualEntry: validated.isManualEntry,
        reason: validated.reason || null,
        branchId: session.user.activeBranchId || undefined,
      },
      include: {
        employee: {
          select: {
            firstName: true,
            lastName: true,
            employeeCode: true,
          },
        },
      },
    })

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "CREATE",
        module: "attendance",
        targetId: record.id,
        details: {
          employeeId: validated.employeeId,
          employeeName: `${employee.firstName} ${employee.lastName}`,
          date: dateOnly.toISOString(),
          status: validated.status,
          lateMinutes,
          undertimeMinutes,
        },
      },
    })

    return jsonResponse({ data: record }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
