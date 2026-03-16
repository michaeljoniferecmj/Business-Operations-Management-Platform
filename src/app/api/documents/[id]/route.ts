import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"

type RouteParams = { params: Promise<{ id: string }> }

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("documents:delete")
    const { id } = await params

    const existing = await prisma.document.findUnique({
      where: { id },
      include: {
        employee: {
          select: { firstName: true, lastName: true, employeeCode: true },
        },
      },
    })

    if (!existing) {
      return errorResponse("Document not found", 404)
    }

    await prisma.document.delete({ where: { id } })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "DELETE",
        module: "documents",
        targetId: id,
        details: {
          title: existing.title,
          category: existing.category,
          employeeId: existing.employeeId,
          employeeName: `${existing.employee.firstName} ${existing.employee.lastName}`,
        },
      },
    })

    return jsonResponse({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}
