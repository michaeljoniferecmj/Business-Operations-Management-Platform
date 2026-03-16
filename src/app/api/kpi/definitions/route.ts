import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

const createKpiDefinitionSchema = z.object({
  name: z.string().min(1, "KPI name is required").max(100),
  description: z.string().max(500).optional(),
  unit: z.string().min(1, "Unit is required").max(50),
  targetType: z.enum(["HIGHER_IS_BETTER", "LOWER_IS_BETTER", "EXACT"]),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("kpi:view")
    const { searchParams } = new URL(req.url)
    const activeOnly = searchParams.get("activeOnly") !== "false"

    const where: any = {}
    if (activeOnly) where.isActive = true

    const data = await prisma.kpiDefinition.findMany({
      where,
      orderBy: { name: "asc" },
      include: { _count: { select: { records: true } } },
    })

    return jsonResponse({ data })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("kpi:create")
    const body = await req.json()
    const validated = createKpiDefinitionSchema.parse(body)

    const definition = await prisma.kpiDefinition.create({
      data: {
        name: validated.name,
        description: validated.description || null,
        unit: validated.unit,
        targetType: validated.targetType,
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.CREATE,
      module: AuditModule.KPI,
      targetId: definition.id,
      details: { name: validated.name },
    })

    return jsonResponse({ data: definition }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
