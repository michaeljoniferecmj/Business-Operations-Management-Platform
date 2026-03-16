import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { z } from "zod"
import { hashSync } from "bcryptjs"

const createUserSchema = z.object({
  email: z.string().email("Valid email is required"),
  name: z.string().min(1, "Name is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["OWNER", "ADMIN", "HR", "PAYROLL_STAFF", "INVENTORY_STAFF", "SALES_MANAGER", "TEAM_LEAD", "EMPLOYEE"]),
  employeeId: z.string().optional(),
})

export async function GET(req: NextRequest) {
  try {
    await requirePermission("users:view")

    const users = await prisma.user.findMany({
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
      orderBy: { createdAt: "desc" },
    })

    return jsonResponse({ data: users })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("users:create")
    const body = await req.json()
    const validated = createUserSchema.parse(body)

    const existingUser = await prisma.user.findUnique({
      where: { email: validated.email },
    })

    if (existingUser) {
      return errorResponse("A user with this email already exists", 409)
    }

    if (validated.employeeId) {
      const existingLink = await prisma.user.findUnique({
        where: { employeeId: validated.employeeId },
      })
      if (existingLink) {
        return errorResponse("This employee is already linked to another user", 409)
      }
    }

    const hashedPassword = hashSync(validated.password, 10)

    const user = await prisma.user.create({
      data: {
        email: validated.email,
        name: validated.name,
        hashedPassword,
        role: validated.role,
        employeeId: validated.employeeId ?? null,
      },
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

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "CREATE",
        module: "users",
        targetId: user.id,
        details: {
          email: validated.email,
          name: validated.name,
          role: validated.role,
        },
      },
    })

    return jsonResponse({ data: user }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
