import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

const updateProfileSchema = z.object({
  phone: z.string().max(50, "Phone must be 50 characters or fewer").optional().nullable(),
  address: z.string().max(500, "Address must be 500 characters or fewer").optional().nullable(),
  emergencyContact: z.string().max(200, "Emergency contact must be 200 characters or fewer").optional().nullable(),
  photoUrl: z.string().url("Photo URL must be a valid URL").optional().nullable(),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("self-service:view")

    const employeeId = session.user.employeeId
    if (!employeeId) {
      return errorResponse("No employee record linked to your account", 404)
    }

    const now = new Date()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0)

    const [employee, documentsCount, attendanceCount] = await Promise.all([
      prisma.employee.findUnique({
        where: { id: employeeId },
        include: {
          branch: { select: { id: true, name: true, code: true } },
        },
      }),
      prisma.document.count({
        where: { employeeId },
      }),
      prisma.attendanceRecord.count({
        where: {
          employeeId,
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
    ])

    if (!employee) {
      return errorResponse("Employee record not found", 404)
    }

    return jsonResponse({
      data: {
        ...employee,
        documentsCount,
        attendanceThisMonth: attendanceCount,
      },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await requirePermission("self-service:edit")

    const employeeId = session.user.employeeId
    if (!employeeId) {
      return errorResponse("No employee record linked to your account", 404)
    }

    const body = await req.json()
    const validated = updateProfileSchema.parse(body)

    const updated = await prisma.employee.update({
      where: { id: employeeId },
      data: {
        phone: validated.phone !== undefined ? validated.phone : undefined,
        address: validated.address !== undefined ? validated.address : undefined,
        emergencyContact: validated.emergencyContact !== undefined ? validated.emergencyContact : undefined,
        photoUrl: validated.photoUrl !== undefined ? validated.photoUrl : undefined,
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.UPDATE,
      module: AuditModule.SELF_SERVICE,
      targetId: employeeId,
      details: { updatedFields: Object.keys(validated).filter((k) => validated[k as keyof typeof validated] !== undefined) },
    })

    return jsonResponse({ data: updated })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
