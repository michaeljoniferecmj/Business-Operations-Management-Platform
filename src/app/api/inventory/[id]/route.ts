import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { z } from "zod"

const updateInventorySchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional().or(z.literal("")).or(z.null()),
  category: z.string().min(1).optional(),
  unit: z.string().min(1).optional(),
  reorderThreshold: z.coerce.number().int().nonnegative().optional(),
  costPrice: z.coerce.number().positive().optional(),
  sellingPrice: z.coerce.number().positive().optional(),
})

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    await requirePermission("inventory:view")
    const { id } = await params

    const item = await prisma.inventoryItem.findUnique({
      where: { id },
      include: {
        movements: {
          orderBy: { createdAt: "desc" },
          take: 20,
          include: {
            performedBy: {
              select: {
                firstName: true,
                lastName: true,
                employeeCode: true,
              },
            },
          },
        },
      },
    })

    if (!item) {
      return errorResponse("Inventory item not found", 404)
    }

    if (!item.isActive) {
      return errorResponse("Inventory item not found", 404)
    }

    return jsonResponse({ data: item })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("inventory:edit")
    const { id } = await params
    const body = await req.json()
    const validated = updateInventorySchema.parse(body)

    const existing = await prisma.inventoryItem.findUnique({ where: { id } })
    if (!existing || !existing.isActive) {
      return errorResponse("Inventory item not found", 404)
    }

    // Build update data, excluding stock (stock only changes through movements)
    const updateData: any = {}
    if (validated.name !== undefined) updateData.name = validated.name
    if (validated.description !== undefined) updateData.description = validated.description || null
    if (validated.category !== undefined) updateData.category = validated.category
    if (validated.unit !== undefined) updateData.unit = validated.unit
    if (validated.reorderThreshold !== undefined) updateData.reorderThreshold = validated.reorderThreshold
    if (validated.costPrice !== undefined) updateData.costPrice = validated.costPrice
    if (validated.sellingPrice !== undefined) updateData.sellingPrice = validated.sellingPrice

    const item = await prisma.inventoryItem.update({
      where: { id },
      data: updateData,
    })

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "UPDATE",
        module: "inventory",
        targetId: id,
        details: {
          itemCode: existing.itemCode,
          name: existing.name,
          changes: Object.keys(validated).filter(
            (key) => (validated as any)[key] !== undefined
          ),
        },
      },
    })

    return jsonResponse({ data: item })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("inventory:delete")
    const { id } = await params

    const existing = await prisma.inventoryItem.findUnique({ where: { id } })
    if (!existing || !existing.isActive) {
      return errorResponse("Inventory item not found", 404)
    }

    // Soft delete: set isActive = false
    await prisma.inventoryItem.update({
      where: { id },
      data: { isActive: false },
    })

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "DELETE",
        module: "inventory",
        targetId: id,
        details: {
          itemCode: existing.itemCode,
          name: existing.name,
          softDelete: true,
        },
      },
    })

    return jsonResponse({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}
