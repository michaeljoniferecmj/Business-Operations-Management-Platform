import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { updateBranchSchema } from "@/lib/validators/branch"
import { z } from "zod"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("branches:view")
    const { id } = await params

    const branch = await prisma.branch.findUnique({
      where: { id },
      include: {
        settings: true,
        _count: {
          select: {
            employees: true,
            users: true,
            inventoryItems: true,
            saleRecords: true,
            attendanceRecords: true,
            payrollPeriods: true,
          },
        },
      },
    })

    if (!branch) {
      return errorResponse("Branch not found", 404)
    }

    return jsonResponse({ data: branch })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("branches:edit")
    const { id } = await params
    const body = await req.json()
    const validated = updateBranchSchema.parse(body)

    const existing = await prisma.branch.findUnique({ where: { id } })
    if (!existing) {
      return errorResponse("Branch not found", 404)
    }

    // If setting code, check uniqueness
    if (validated.code && validated.code !== existing.code) {
      const codeConflict = await prisma.branch.findUnique({
        where: { code: validated.code },
      })
      if (codeConflict) {
        return errorResponse(`Branch code "${validated.code}" already exists`, 409)
      }
    }

    // If setting isMain=true, unset any existing main branch
    if (validated.isMain === true && !existing.isMain) {
      await prisma.branch.updateMany({
        where: { isMain: true },
        data: { isMain: false },
      })
    }

    const branch = await prisma.branch.update({
      where: { id },
      data: {
        ...(validated.code !== undefined && { code: validated.code }),
        ...(validated.name !== undefined && { name: validated.name }),
        ...(validated.address !== undefined && { address: validated.address || null }),
        ...(validated.phone !== undefined && { phone: validated.phone || null }),
        ...(validated.email !== undefined && { email: validated.email || null }),
        ...(validated.isMain !== undefined && { isMain: validated.isMain }),
        ...(validated.isActive !== undefined && { isActive: validated.isActive }),
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.UPDATE,
      module: AuditModule.BRANCH,
      targetId: branch.id,
      details: validated,
    })

    return jsonResponse({ data: branch })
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
    const session = await requirePermission("branches:delete")
    const { id } = await params

    const branch = await prisma.branch.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            employees: true,
            users: true,
            inventoryItems: true,
            saleRecords: true,
            attendanceRecords: true,
            payrollPeriods: true,
          },
        },
      },
    })

    if (!branch) {
      return errorResponse("Branch not found", 404)
    }

    // Prevent deleting if branch has associated records
    const totalLinked =
      branch._count.employees +
      branch._count.users +
      branch._count.inventoryItems +
      branch._count.saleRecords +
      branch._count.attendanceRecords +
      branch._count.payrollPeriods

    if (totalLinked > 0) {
      return errorResponse(
        `Cannot delete branch "${branch.name}" because it has associated records (${branch._count.employees} employees, ${branch._count.inventoryItems} inventory items, ${branch._count.saleRecords} sales, ${branch._count.attendanceRecords} attendance records, ${branch._count.payrollPeriods} payroll periods). Remove or reassign these records first.`,
        409
      )
    }

    await prisma.branch.delete({ where: { id } })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.DELETE,
      module: AuditModule.BRANCH,
      targetId: id,
      details: { code: branch.code, name: branch.name },
    })

    return jsonResponse({ message: "Branch deleted successfully" })
  } catch (error) {
    return handleApiError(error)
  }
}
