import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse, getBranchFilter } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

const createPayrollPeriodSchema = z.object({
  name: z.string().min(1, "Period name is required").max(100),
  startDate: z.coerce.date({ error: "Please provide a valid start date" }),
  endDate: z.coerce.date({ error: "Please provide a valid end date" }),
  notes: z.string().max(500).optional(),
}).refine((data) => data.endDate > data.startDate, {
  message: "End date must be after start date",
  path: ["endDate"],
})

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("payroll:view")
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10")
    const status = searchParams.get("status") || ""

    const where: any = { ...getBranchFilter(session) }
    if (status) {
      where.status = status
    }

    const [data, total] = await Promise.all([
      prisma.payrollPeriod.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          createdBy: { select: { name: true } },
          approvedBy: { select: { name: true } },
          _count: { select: { records: true } },
        },
      }),
      prisma.payrollPeriod.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("payroll:create")
    const body = await req.json()
    const validated = createPayrollPeriodSchema.parse(body)

    // Check for overlapping periods
    const existing = await prisma.payrollPeriod.findFirst({
      where: {
        OR: [
          { startDate: { lte: validated.endDate }, endDate: { gte: validated.startDate } },
        ],
      },
    })

    if (existing) {
      return errorResponse("A payroll period already exists that overlaps with these dates", 409)
    }

    const period = await prisma.payrollPeriod.create({
      data: {
        name: validated.name,
        startDate: validated.startDate,
        endDate: validated.endDate,
        notes: validated.notes || null,
        createdById: session.user.id,
        branchId: session.user.activeBranchId || undefined,
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.CREATE,
      module: AuditModule.PAYROLL,
      targetId: period.id,
      details: { name: validated.name },
    })

    return jsonResponse({ data: period }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
