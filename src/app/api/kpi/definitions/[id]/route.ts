import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  unit: z.string().min(1).max(50).optional(),
  targetType: z.enum(["HIGHER_IS_BETTER", "LOWER_IS_BETTER", "EXACT"]).optional(),
  isActive: z.boolean().optional(),
})

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("kpi:view")
    const { id } = await params

    const definition = await prisma.kpiDefinition.findUnique({
      where: { id },
      include: {
        records: {
          include: {
            employee: { select: { firstName: true, lastName: true, employeeCode: true } },
          },
          orderBy: { periodStart: "desc" },
          take: 50,
        },
      },
    })

    if (!definition) {
      return errorResponse("KPI definition not found", 404)
    }

    return jsonResponse({ data: definition })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("kpi:edit")
    const { id } = await params
    const body = await req.json()
    const validated = updateSchema.parse(body)

    const existing = await prisma.kpiDefinition.findUnique({ where: { id } })
    if (!existing) {
      return errorResponse("KPI definition not found", 404)
    }

    const updated = await prisma.kpiDefinition.update({
      where: { id },
      data: validated,
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.UPDATE,
      module: AuditModule.KPI,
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

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("kpi:edit")
    const { id } = await params

    const existing = await prisma.kpiDefinition.findUnique({ where: { id } })
    if (!existing) {
      return errorResponse("KPI definition not found", 404)
    }

    // Soft delete
    await prisma.kpiDefinition.update({
      where: { id },
      data: { isActive: false },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.DELETE,
      module: AuditModule.KPI,
      targetId: id,
      details: { name: existing.name },
    })

    return jsonResponse({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}
