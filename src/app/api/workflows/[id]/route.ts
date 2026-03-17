import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { updateWorkflowSchema } from "@/lib/validators/workflow"
import { z } from "zod"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("workflows:view")
    const { id } = await params

    const rule = await prisma.workflowRule.findUnique({
      where: { id },
      include: {
        branch: { select: { id: true, name: true } },
        logs: {
          orderBy: { triggeredAt: "desc" },
          take: 20,
        },
      },
    })

    if (!rule) {
      return errorResponse("Workflow rule not found", 404)
    }

    return jsonResponse({ data: rule })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("workflows:edit")
    const { id } = await params
    const body = await req.json()
    const validated = updateWorkflowSchema.parse(body)

    const existing = await prisma.workflowRule.findUnique({ where: { id } })
    if (!existing) {
      return errorResponse("Workflow rule not found", 404)
    }

    const updateData: any = {}
    if (validated.name !== undefined) updateData.name = validated.name
    if (validated.description !== undefined) updateData.description = validated.description
    if (validated.triggerType !== undefined) updateData.triggerType = validated.triggerType
    if (validated.conditions !== undefined) updateData.conditions = validated.conditions
    if (validated.actions !== undefined) updateData.actions = validated.actions
    if (validated.branchId !== undefined) updateData.branchId = validated.branchId || null
    if (validated.isActive !== undefined) updateData.isActive = validated.isActive

    const updated = await prisma.workflowRule.update({
      where: { id },
      data: updateData,
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.UPDATE,
      module: AuditModule.WORKFLOW,
      targetId: id,
      details: { name: updated.name, changes: Object.keys(updateData) },
    })

    return jsonResponse({ data: updated })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("workflows:delete")
    const { id } = await params

    const existing = await prisma.workflowRule.findUnique({ where: { id } })
    if (!existing) {
      return errorResponse("Workflow rule not found", 404)
    }

    await prisma.workflowRule.delete({ where: { id } })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.DELETE,
      module: AuditModule.WORKFLOW,
      targetId: id,
      details: { name: existing.name },
    })

    return jsonResponse({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}
