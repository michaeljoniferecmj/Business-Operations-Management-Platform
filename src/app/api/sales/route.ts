import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse, getBranchFilter } from "@/lib/api-utils"
import { z } from "zod"

const createSaleSchema = z.object({
  date: z.coerce.date(),
  employeeId: z.string().min(1, "Employee ID is required"),
  productName: z.string().min(1, "Product name is required"),
  quantity: z.coerce.number().int().positive("Quantity must be a positive integer"),
  unitPrice: z.coerce.number().positive("Unit price must be positive"),
  notes: z.string().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("sales:view")
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10")
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")
    const employeeId = searchParams.get("employeeId")
    const search = searchParams.get("search") || ""

    const where: any = { ...getBranchFilter(session) }

    if (employeeId) {
      where.employeeId = employeeId
    }

    if (search) {
      where.productName = { contains: search, mode: "insensitive" }
    }

    if (dateFrom || dateTo) {
      where.date = {}
      if (dateFrom) {
        where.date.gte = new Date(dateFrom)
      }
      if (dateTo) {
        where.date.lte = new Date(dateTo)
      }
    }

    const [data, total] = await Promise.all([
      prisma.saleRecord.findMany({
        where,
        include: {
          employee: {
            select: {
              firstName: true,
              lastName: true,
              employeeCode: true,
            },
          },
        },
        orderBy: { date: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.saleRecord.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("sales:create")
    const body = await req.json()
    const validated = createSaleSchema.parse(body)

    // Verify employee exists
    const employee = await prisma.employee.findUnique({
      where: { id: validated.employeeId },
    })
    if (!employee) {
      return errorResponse("Employee not found", 404)
    }

    // Auto-calculate totalAmount
    const totalAmount = validated.quantity * validated.unitPrice

    // Normalize date to date-only for the @db.Date column
    const dateOnly = new Date(validated.date)
    dateOnly.setHours(0, 0, 0, 0)

    const sale = await prisma.saleRecord.create({
      data: {
        date: dateOnly,
        employeeId: validated.employeeId,
        productName: validated.productName,
        quantity: validated.quantity,
        unitPrice: validated.unitPrice,
        totalAmount,
        notes: validated.notes || null,
        branchId: session.user.activeBranchId || undefined,
      },
      include: {
        employee: {
          select: {
            firstName: true,
            lastName: true,
            employeeCode: true,
          },
        },
      },
    })

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "CREATE",
        module: "sales",
        targetId: sale.id,
        details: {
          employeeId: validated.employeeId,
          employeeName: `${employee.firstName} ${employee.lastName}`,
          productName: validated.productName,
          quantity: validated.quantity,
          unitPrice: validated.unitPrice,
          totalAmount,
          date: dateOnly.toISOString(),
        },
      },
    })

    return jsonResponse({ data: sale }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
