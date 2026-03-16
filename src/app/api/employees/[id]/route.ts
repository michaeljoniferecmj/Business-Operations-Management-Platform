import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { z } from "zod"

const updateEmployeeSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  email: z.string().email().optional().or(z.literal("")).or(z.null()),
  phone: z.string().optional().or(z.literal("")).or(z.null()),
  position: z.string().min(1).optional(),
  department: z.string().min(1).optional(),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"]).optional(),
  employmentStatus: z.enum(["ACTIVE", "INACTIVE", "TERMINATED", "ON_LEAVE"]).optional(),
  hireDate: z.coerce.date().optional(),
  terminationDate: z.coerce.date().optional().or(z.null()),
  compensationRate: z.coerce.number().positive().optional(),
  address: z.string().optional().or(z.literal("")).or(z.null()),
  emergencyContact: z.string().optional().or(z.literal("")).or(z.null()),
  notes: z.string().optional().or(z.literal("")).or(z.null()),
})

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    await requirePermission("employees:view")
    const { id } = await params

    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        documents: { orderBy: { createdAt: "desc" } },
        user: { select: { id: true, email: true, role: true, isActive: true } },
      },
    })

    if (!employee) {
      return errorResponse("Employee not found", 404)
    }

    return jsonResponse({ data: employee })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("employees:edit")
    const { id } = await params
    const body = await req.json()
    const validated = updateEmployeeSchema.parse(body)

    const existing = await prisma.employee.findUnique({ where: { id } })
    if (!existing) {
      return errorResponse("Employee not found", 404)
    }

    const employee = await prisma.employee.update({
      where: { id },
      data: validated as any,
    })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "UPDATE",
        module: "employees",
        targetId: id,
        details: { changes: Object.keys(validated) },
      },
    })

    return jsonResponse({ data: employee })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("employees:delete")
    const { id } = await params

    const existing = await prisma.employee.findUnique({ where: { id } })
    if (!existing) {
      return errorResponse("Employee not found", 404)
    }

    await prisma.employee.delete({ where: { id } })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "DELETE",
        module: "employees",
        targetId: id,
        details: { employeeCode: existing.employeeCode, name: `${existing.firstName} ${existing.lastName}` },
      },
    })

    return jsonResponse({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}
