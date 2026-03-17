import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("ai-assistant:view")
    const { id } = await params

    const conversation = await prisma.aiConversation.findUnique({
      where: { id },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            role: true,
            content: true,
            createdAt: true,
          },
        },
      },
    })

    if (!conversation) {
      return errorResponse("Conversation not found", 404)
    }

    if (conversation.userId !== session.user.id) {
      return errorResponse("You do not have access to this conversation", 403)
    }

    return jsonResponse({
      data: {
        id: conversation.id,
        title: conversation.title,
        messages: conversation.messages,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("ai-assistant:view")
    const { id } = await params

    const conversation = await prisma.aiConversation.findUnique({
      where: { id },
      select: { id: true, title: true, userId: true },
    })

    if (!conversation) {
      return errorResponse("Conversation not found", 404)
    }

    if (conversation.userId !== session.user.id) {
      return errorResponse("You do not have access to this conversation", 403)
    }

    await prisma.aiConversation.delete({ where: { id } })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.DELETE,
      module: AuditModule.AI_ASSISTANT,
      targetId: id,
      details: { title: conversation.title },
    })

    return jsonResponse({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}
