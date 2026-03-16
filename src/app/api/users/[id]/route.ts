import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { z } from "zod"
import { hashSync } from "bcryptjs"

const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  role: z.enum(["OWNER", "ADMIN", "HR", "PAYROLL_STAFF", "INVENTORY_STAFF", "SALES_MANAGER", "TEAM_LEAD", "EMPLOYEE"]).optional(),
  isActive: z.boolean().optional(),
  employeeId: z.string().optional().nullable(),
  password: z.string().min(6, "Password must be at least 6 characters").optional(),
})

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    await requirePermission("users:view")
    const { id } = await params

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        employeeId: true,
        employee: {
          select: { firstName: true, lastName: true, employeeCode: true },
        },
        createdAt: true,
        updatedAt: true,
      },
    })

    if (!user) {
      return errorResponse("User not found", 404)
    }

    return jsonResponse({ data: user })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("users:edit")
    const { id } = await params
    const body = await req.json()
    const validated = updateUserSchema.parse(body)

    const existing = await prisma.user.findUnique({ where: { id } })
    if (!existing) {
      return errorResponse("User not found", 404)
    }

    if (validated.employeeId !== undefined && validated.employeeId !== null) {
      const existingLink = await prisma.user.findUnique({
        where: { employeeId: validated.employeeId },
      })
      if (existingLink && existingLink.id !== id) {
        return errorResponse("This employee is already linked to another user", 409)
      }
    }

    const updateData: any = {}

    if (validated.name !== undefined) updateData.name = validated.name
    if (validated.role !== undefined) updateData.role = validated.role
    if (validated.isActive !== undefined) updateData.isActive = validated.isActive
    if (validated.employeeId !== undefined) updateData.employeeId = validated.employeeId

    if (validated.password) {
      updateData.hashedPassword = hashSync(validated.password, 10)
    }

    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        employeeId: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    const auditDetails: any = { changes: Object.keys(validated).filter((k) => k !== "password") }
    if (validated.password) {
      auditDetails.passwordReset = true
    }

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "UPDATE",
        module: "users",
        targetId: id,
        details: auditDetails,
      },
    })

    return jsonResponse({ data: user })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
