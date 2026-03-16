import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

const kpiRecordSchema = z.object({
  definitionId: z.string().min(1),
  employeeId: z.string().min(1),
  periodType: z.enum(["WEEKLY", "MONTHLY", "QUARTERLY", "ANNUAL"]),
  periodStart: z.coerce.date(),
  periodEnd: z.coerce.date(),
  targetValue: z.coerce.number().min(0),
  actualValue: z.coerce.number().min(0),
})

const bulkSchema = z.object({
  records: z.array(kpiRecordSchema).min(1, "At least one record is required"),
})

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("kpi:create")
    const body = await req.json()
    const validated = bulkSchema.parse(body)

    const results = []
    for (const record of validated.records) {
      const result = await prisma.kpiRecord.upsert({
        where: {
          definitionId_employeeId_periodStart_periodEnd: {
            definitionId: record.definitionId,
            employeeId: record.employeeId,
            periodStart: record.periodStart,
            periodEnd: record.periodEnd,
          },
        },
        update: {
          periodType: record.periodType,
          targetValue: record.targetValue,
          actualValue: record.actualValue,
        },
        create: {
          definitionId: record.definitionId,
          employeeId: record.employeeId,
          periodType: record.periodType,
          periodStart: record.periodStart,
          periodEnd: record.periodEnd,
          targetValue: record.targetValue,
          actualValue: record.actualValue,
        },
      })
      results.push(result)
    }

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.CREATE,
      module: AuditModule.KPI,
      details: { recordsUpserted: results.length },
    })

    return jsonResponse({ data: results, count: results.length }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
