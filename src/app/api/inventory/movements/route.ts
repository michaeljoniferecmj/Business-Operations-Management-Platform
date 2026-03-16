import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { z } from "zod"

const createMovementSchema = z
  .object({
    itemId: z.string().min(1, "Item ID is required"),
    type: z.enum(["STOCK_IN", "STOCK_OUT", "ADJUSTMENT"]),
    quantity: z.coerce.number().int().positive("Quantity must be a positive integer"),
    reason: z.string().optional(),
    performedById: z.string().min(1, "Performer ID is required"),
  })
  .refine(
    (data) => {
      if (data.type === "ADJUSTMENT" && (!data.reason || data.reason.trim() === "")) {
        return false
      }
      return true
    },
    {
      message: "Reason is required for stock adjustments",
      path: ["reason"],
    }
  )

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("inventory:view")
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10")
    const itemId = searchParams.get("itemId")
    const type = searchParams.get("type")
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")

    const where: any = {}

    if (itemId) {
      where.itemId = itemId
    }

    if (type) {
      where.type = type
    }

    if (dateFrom || dateTo) {
      where.createdAt = {}
      if (dateFrom) {
        where.createdAt.gte = new Date(dateFrom)
      }
      if (dateTo) {
        const toDate = new Date(dateTo)
        toDate.setHours(23, 59, 59, 999)
        where.createdAt.lte = toDate
      }
    }

    const [data, total] = await Promise.all([
      prisma.stockMovement.findMany({
        where,
        include: {
          item: {
            select: {
              itemCode: true,
              name: true,
              unit: true,
            },
          },
          performedBy: {
            select: {
              firstName: true,
              lastName: true,
              employeeCode: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.stockMovement.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("inventory:adjust")
    const body = await req.json()
    const validated = createMovementSchema.parse(body)

    // Verify the performer exists
    const performer = await prisma.employee.findUnique({
      where: { id: validated.performedById },
    })
    if (!performer) {
      return errorResponse("Performer employee not found", 404)
    }

    // Use a transaction to ensure atomic stock update
    const result = await prisma.$transaction(async (tx) => {
      // 1. Get current item with a lock-safe read
      const item = await tx.inventoryItem.findUnique({
        where: { id: validated.itemId },
      })

      if (!item || !item.isActive) {
        throw new Error("ITEM_NOT_FOUND")
      }

      // 2. Calculate new balance based on movement type
      let newBalance: number
      let storedQuantity: number = validated.quantity

      switch (validated.type) {
        case "STOCK_IN":
          newBalance = item.currentStock + validated.quantity
          break

        case "STOCK_OUT":
          newBalance = item.currentStock - validated.quantity
          if (newBalance < 0) {
            throw new Error("INSUFFICIENT_STOCK")
          }
          break

        case "ADJUSTMENT":
          // quantity represents the new absolute stock level
          // Store the delta as the movement quantity for record-keeping
          storedQuantity = validated.quantity - item.currentStock
          newBalance = validated.quantity
          break

        default:
          throw new Error("INVALID_TYPE")
      }

      // 3. Update item currentStock
      await tx.inventoryItem.update({
        where: { id: validated.itemId },
        data: { currentStock: newBalance },
      })

      // 4. Create movement record with balanceAfter
      const movement = await tx.stockMovement.create({
        data: {
          itemId: validated.itemId,
          type: validated.type as any,
          quantity: storedQuantity,
          balanceAfter: newBalance,
          reason: validated.reason || null,
          performedById: validated.performedById,
        },
        include: {
          item: {
            select: {
              itemCode: true,
              name: true,
              unit: true,
            },
          },
          performedBy: {
            select: {
              firstName: true,
              lastName: true,
              employeeCode: true,
            },
          },
        },
      })

      return { movement, item, newBalance }
    })

    // Audit log (outside transaction since it's non-critical)
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "STOCK_MOVEMENT",
        module: "inventory",
        targetId: result.movement.id,
        details: {
          itemId: validated.itemId,
          itemCode: result.item.itemCode,
          itemName: result.item.name,
          type: validated.type,
          quantity: validated.quantity,
          previousStock: result.item.currentStock,
          newStock: result.newBalance,
          reason: validated.reason || null,
          performedBy: `${performer.firstName} ${performer.lastName}`,
        },
      },
    })

    return jsonResponse({ data: result.movement }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    if (error instanceof Error) {
      if (error.message === "ITEM_NOT_FOUND") {
        return errorResponse("Inventory item not found", 404)
      }
      if (error.message === "INSUFFICIENT_STOCK") {
        return errorResponse(
          "Insufficient stock. Cannot reduce below zero.",
          400
        )
      }
    }
    return handleApiError(error)
  }
}
