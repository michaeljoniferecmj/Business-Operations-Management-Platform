import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { hasPermission } from "@/lib/permissions"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { reviewLeaveRequestSchema } from "@/lib/validators/leave"
import { Role } from "@prisma/client"
import { z } from "zod"

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const session = await requireAuth()
    const role = session.user.role as Role
    const { id } = await context.params

    const canViewAll = hasPermission(role, "leave:view-all")
    const canViewOwn = hasPermission(role, "leave:view-own")

    if (!canViewAll && !canViewOwn) {
      return errorResponse("Forbidden", 403)
    }

    const leaveRequest = await prisma.leaveRequest.findUnique({
      where: { id },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            department: true,
            position: true,
            employeeCode: true,
          },
        },
        reviewedBy: { select: { id: true, name: true } },
      },
    })

    if (!leaveRequest) {
      return errorResponse("Leave request not found", 404)
    }

    // If user can only view own, verify ownership
    if (!canViewAll) {
      if (leaveRequest.employeeId !== session.user.employeeId) {
        return errorResponse("Forbidden", 403)
      }
    }

    return jsonResponse({ data: leaveRequest })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    const session = await requireAuth()
    const role = session.user.role as Role
    const { id } = await context.params

    if (!hasPermission(role, "leave:approve")) {
      return errorResponse("Forbidden", 403)
    }

    const body = await req.json()
    const validated = reviewLeaveRequestSchema.parse(body)

    const existing = await prisma.leaveRequest.findUnique({
      where: { id },
      include: {
        employee: { select: { firstName: true, lastName: true } },
      },
    })

    if (!existing) {
      return errorResponse("Leave request not found", 404)
    }

    if (existing.status !== "PENDING") {
      return errorResponse("Only pending leave requests can be reviewed", 400)
    }

    const newStatus = validated.action === "approve" ? "APPROVED" : "REJECTED"

    const updated = await prisma.leaveRequest.update({
      where: { id },
      data: {
        status: newStatus,
        reviewedById: session.user.id,
        reviewedAt: new Date(),
        reviewNote: validated.reviewNote || null,
      },
      include: {
        employee: {
          select: { firstName: true, lastName: true, department: true },
        },
        reviewedBy: { select: { name: true } },
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: validated.action === "approve" ? AuditAction.APPROVE : AuditAction.REJECT,
      module: AuditModule.LEAVE_REQUEST,
      targetId: id,
      details: {
        employeeName: `${existing.employee.firstName} ${existing.employee.lastName}`,
        leaveType: existing.leaveType,
        action: validated.action,
        reviewNote: validated.reviewNote,
      },
    })

    return jsonResponse({ data: updated })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const session = await requireAuth()
    const role = session.user.role as Role
    const { id } = await context.params

    if (!hasPermission(role, "leave:request")) {
      return errorResponse("Forbidden", 403)
    }

    const existing = await prisma.leaveRequest.findUnique({
      where: { id },
    })

    if (!existing) {
      return errorResponse("Leave request not found", 404)
    }

    // Only allow cancelling own requests
    if (existing.employeeId !== session.user.employeeId) {
      return errorResponse("You can only cancel your own leave requests", 403)
    }

    if (existing.status !== "PENDING") {
      return errorResponse("Only pending leave requests can be cancelled", 400)
    }

    const updated = await prisma.leaveRequest.update({
      where: { id },
      data: { status: "CANCELLED" },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.CANCEL,
      module: AuditModule.LEAVE_REQUEST,
      targetId: id,
      details: { leaveType: existing.leaveType },
    })

    return jsonResponse({ data: updated })
  } catch (error) {
    return handleApiError(error)
  }
}
