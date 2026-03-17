import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

const updateTemplateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  channel: z.enum(["EMAIL", "SMS"]).optional(),
  subject: z.string().max(200).optional(),
  body: z.string().min(1).max(5000).optional(),
  variables: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
})

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("messaging:templates")
    const { id } = await params

    const template = await prisma.messageTemplate.findUnique({
      where: { id },
      include: {
        _count: { select: { messages: true } },
      },
    })

    if (!template) {
      return errorResponse("Template not found", 404)
    }

    return jsonResponse({ data: template })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("messaging:templates")
    const { id } = await params
    const body = await req.json()
    const validated = updateTemplateSchema.parse(body)

    const existing = await prisma.messageTemplate.findUnique({ where: { id } })
    if (!existing) {
      return errorResponse("Template not found", 404)
    }

    const updated = await prisma.messageTemplate.update({
      where: { id },
      data: validated,
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.UPDATE,
      module: AuditModule.MESSAGE_TEMPLATE,
      targetId: id,
      details: validated,
    })

    return jsonResponse({ data: updated })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("messaging:templates")
    const { id } = await params

    const existing = await prisma.messageTemplate.findUnique({ where: { id } })
    if (!existing) {
      return errorResponse("Template not found", 404)
    }

    // Check if template is in use by any messages
    const messageCount = await prisma.message.count({
      where: { templateId: id },
    })

    if (messageCount > 0) {
      // Soft delete by deactivating
      await prisma.messageTemplate.update({
        where: { id },
        data: { isActive: false },
      })
    } else {
      await prisma.messageTemplate.delete({ where: { id } })
    }

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.DELETE,
      module: AuditModule.MESSAGE_TEMPLATE,
      targetId: id,
      details: { name: existing.name, softDeleted: messageCount > 0 },
    })

    return jsonResponse({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}
