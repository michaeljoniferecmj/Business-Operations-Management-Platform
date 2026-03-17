import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("messaging:view")
    const { id } = await params

    const message = await prisma.message.findUnique({
      where: { id },
      include: {
        recipient: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeCode: true,
            email: true,
            phone: true,
          },
        },
        sentBy: { select: { id: true, name: true } },
        template: { select: { id: true, name: true } },
        batch: { select: { id: true, totalCount: true, sentCount: true, failedCount: true, status: true } },
      },
    })

    if (!message) {
      return errorResponse("Message not found", 404)
    }

    return jsonResponse({ data: message })
  } catch (error) {
    return handleApiError(error)
  }
}
