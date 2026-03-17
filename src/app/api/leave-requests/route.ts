import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { hasPermission } from "@/lib/permissions"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { createLeaveRequestSchema } from "@/lib/validators/leave"
import { Role } from "@prisma/client"
import { z } from "zod"

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth()
    const role = session.user.role as Role

    const canViewAll = hasPermission(role, "leave:view-all")
    const canViewOwn = hasPermission(role, "leave:view-own")

    if (!canViewAll && !canViewOwn) {
      return errorResponse("Forbidden", 403)
    }

    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10")
    const status = searchParams.get("status") || ""
    const employeeId = searchParams.get("employeeId") || ""

    const where: any = {}

    if (!canViewAll) {
      // User can only see their own leave requests
      if (session.user.employeeId) {
        where.employeeId = session.user.employeeId
      } else {
        // No employee record — return empty
        return jsonResponse({ data: [], total: 0, page, pageSize })
      }
    }

    if (status) where.status = status
    if (employeeId && canViewAll) where.employeeId = employeeId

    const [data, total] = await Promise.all([
      prisma.leaveRequest.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          employee: {
            select: { id: true, firstName: true, lastName: true, department: true, employeeCode: true },
          },
          reviewedBy: { select: { name: true } },
        },
      }),
      prisma.leaveRequest.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth()
    const role = session.user.role as Role

    if (!hasPermission(role, "leave:request")) {
      return errorResponse("Forbidden", 403)
    }

    const employeeId = session.user.employeeId
    if (!employeeId) {
      return errorResponse("No employee record linked to your account. Cannot submit leave requests.", 400)
    }

    const body = await req.json()
    const validated = createLeaveRequestSchema.parse(body)

    const leaveRequest = await prisma.leaveRequest.create({
      data: {
        employeeId,
        leaveType: validated.leaveType,
        startDate: validated.startDate,
        endDate: validated.endDate,
        reason: validated.reason || null,
      },
      include: {
        employee: {
          select: { firstName: true, lastName: true, department: true },
        },
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.REQUEST,
      module: AuditModule.LEAVE_REQUEST,
      targetId: leaveRequest.id,
      details: {
        leaveType: validated.leaveType,
        startDate: validated.startDate.toISOString(),
        endDate: validated.endDate.toISOString(),
      },
    })

    return jsonResponse({ data: leaveRequest }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
