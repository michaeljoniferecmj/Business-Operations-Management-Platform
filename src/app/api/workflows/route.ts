import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { createWorkflowSchema } from "@/lib/validators/workflow"
import { z } from "zod"

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("workflows:view")
    const { searchParams } = new URL(req.url)

    const triggerType = searchParams.get("triggerType") || ""
    const active = searchParams.get("active")

    const where: any = {}
    if (triggerType) {
      where.triggerType = triggerType
    }
    if (active === "true") {
      where.isActive = true
    } else if (active === "false") {
      where.isActive = false
    }

    const data = await prisma.workflowRule.findMany({
      where,
      orderBy: { name: "asc" },
      include: {
        branch: { select: { id: true, name: true } },
        _count: { select: { logs: true } },
      },
    })

    return jsonResponse({ data })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("workflows:create")
    const body = await req.json()
    const validated = createWorkflowSchema.parse(body)

    const rule = await prisma.workflowRule.create({
      data: {
        name: validated.name,
        description: validated.description || null,
        triggerType: validated.triggerType,
        conditions: validated.conditions,
        actions: validated.actions,
        branchId: validated.branchId || null,
        isActive: validated.isActive ?? true,
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.CREATE,
      module: AuditModule.WORKFLOW,
      targetId: rule.id,
      details: { name: validated.name, triggerType: validated.triggerType },
    })

    return jsonResponse({ data: rule }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
