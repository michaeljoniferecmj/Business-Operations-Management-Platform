import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { buildAiResponse } from "@/lib/ai-context"
import { sendMessageSchema } from "@/lib/validators/ai-assistant"
import { Role } from "@prisma/client"
import { z } from "zod"

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("ai-assistant:view")

    const conversations = await prisma.aiConversation.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
      include: {
        _count: { select: { messages: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { content: true, createdAt: true },
        },
      },
    })

    const data = conversations.map((c) => ({
      id: c.id,
      title: c.title,
      messageCount: c._count.messages,
      lastMessage: c.messages[0]?.content || null,
      lastMessageAt: c.messages[0]?.createdAt || c.createdAt,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }))

    return jsonResponse({ data })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("ai-assistant:view")
    const body = await req.json()
    const validated = sendMessageSchema.parse(body)

    let conversation: { id: string; title: string | null }
    let isNew = false

    if (validated.conversationId) {
      // Verify ownership
      const existing = await prisma.aiConversation.findUnique({
        where: { id: validated.conversationId },
        select: { id: true, title: true, userId: true },
      })

      if (!existing) {
        return errorResponse("Conversation not found", 404)
      }

      if (existing.userId !== session.user.id) {
        return errorResponse("You do not have access to this conversation", 403)
      }

      conversation = { id: existing.id, title: existing.title }
    } else {
      // Create new conversation with title from first message
      const title = validated.message.length > 50
        ? validated.message.substring(0, 47) + "..."
        : validated.message

      const newConversation = await prisma.aiConversation.create({
        data: {
          title,
          userId: session.user.id,
        },
      })

      conversation = { id: newConversation.id, title: newConversation.title }
      isNew = true
    }

    // Save user message
    const userMessage = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: "USER",
        content: validated.message,
      },
    })

    // Generate AI response using real data
    const aiResponseContent = await buildAiResponse({
      message: validated.message,
      userId: session.user.id,
      role: session.user.role as Role,
      employeeId: session.user.employeeId || null,
    })

    // Save assistant message
    const assistantMessage = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: "ASSISTANT",
        content: aiResponseContent,
      },
    })

    // Update conversation updatedAt
    await prisma.aiConversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    })

    return jsonResponse({
      data: {
        conversationId: conversation.id,
        conversationTitle: conversation.title,
        isNewConversation: isNew,
        userMessage: {
          id: userMessage.id,
          role: userMessage.role,
          content: userMessage.content,
          createdAt: userMessage.createdAt,
        },
        assistantMessage: {
          id: assistantMessage.id,
          role: assistantMessage.role,
          content: assistantMessage.content,
          createdAt: assistantMessage.createdAt,
        },
      },
    }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
