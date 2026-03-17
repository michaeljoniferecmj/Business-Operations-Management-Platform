import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse, getBranchFilter } from "@/lib/api-utils"
import { z } from "zod"

const createInventorySchema = z.object({
  name: z.string().min(1, "Item name is required"),
  description: z.string().optional(),
  category: z.string().min(1, "Category is required"),
  unit: z.string().min(1, "Unit is required"),
  currentStock: z.coerce.number().int().nonnegative("Stock cannot be negative"),
  reorderThreshold: z.coerce.number().int().nonnegative("Reorder threshold cannot be negative"),
  costPrice: z.coerce.number().positive("Cost price must be positive"),
  sellingPrice: z.coerce.number().positive("Selling price must be positive"),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("inventory:view")
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10")
    const search = searchParams.get("search") || ""
    const category = searchParams.get("category") || ""
    const lowStock = searchParams.get("lowStock") === "true"

    const where: any = {
      isActive: true,
      ...getBranchFilter(session),
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { itemCode: { contains: search, mode: "insensitive" } },
      ]
    }

    if (category) {
      where.category = category
    }

    // For lowStock filter, Prisma doesn't natively support comparing two
    // columns, so we fetch matching items and post-filter in application code.
    let data: any[]
    let total: number

    if (lowStock) {
      const [items, count] = await Promise.all([
        prisma.inventoryItem.findMany({
          where,
          orderBy: { createdAt: "desc" },
        }),
        prisma.inventoryItem.count({ where }),
      ])

      const lowStockItems = items.filter(
        (item) => item.currentStock <= item.reorderThreshold
      )
      total = lowStockItems.length
      data = lowStockItems.slice((page - 1) * pageSize, page * pageSize)
    } else {
      ;[data, total] = await Promise.all([
        prisma.inventoryItem.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.inventoryItem.count({ where }),
      ])
    }

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("inventory:create")
    const body = await req.json()
    const validated = createInventorySchema.parse(body)

    // Auto-generate itemCode (INV-0001 pattern)
    const lastItem = await prisma.inventoryItem.findFirst({
      orderBy: { itemCode: "desc" },
    })

    let nextCode = "INV-0001"
    if (lastItem) {
      const num = parseInt(lastItem.itemCode.split("-")[1]) + 1
      nextCode = `INV-${num.toString().padStart(4, "0")}`
    }

    const item = await prisma.inventoryItem.create({
      data: {
        itemCode: nextCode,
        name: validated.name,
        description: validated.description || null,
        category: validated.category,
        unit: validated.unit,
        currentStock: validated.currentStock,
        reorderThreshold: validated.reorderThreshold,
        costPrice: validated.costPrice,
        sellingPrice: validated.sellingPrice,
        branchId: session.user.activeBranchId || undefined,
      },
    })

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "CREATE",
        module: "inventory",
        targetId: item.id,
        details: {
          itemCode: nextCode,
          name: validated.name,
          category: validated.category,
          currentStock: validated.currentStock,
        },
      },
    })

    return jsonResponse({ data: item }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
