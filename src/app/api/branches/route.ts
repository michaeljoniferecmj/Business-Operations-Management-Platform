import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { createBranchSchema } from "@/lib/validators/branch"
import { z } from "zod"

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("branches:view")
    const { searchParams } = new URL(req.url)

    const includeInactive = searchParams.get("includeInactive") === "true"

    const where: any = {}
    if (!includeInactive) {
      where.isActive = true
    }

    const branches = await prisma.branch.findMany({
      where,
      orderBy: [{ isMain: "desc" }, { name: "asc" }],
      include: {
        _count: {
          select: {
            employees: true,
            users: true,
            inventoryItems: true,
            saleRecords: true,
          },
        },
      },
    })

    return jsonResponse({ data: branches })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("branches:create")
    const body = await req.json()
    const validated = createBranchSchema.parse(body)

    // Auto-generate code if not provided
    let code = validated.code
    if (!code) {
      const lastBranch = await prisma.branch.findFirst({
        where: { code: { startsWith: "BR-" } },
        orderBy: { code: "desc" },
      })

      let nextNum = 1
      if (lastBranch) {
        const parts = lastBranch.code.split("-")
        const num = parseInt(parts[1])
        if (!isNaN(num)) {
          nextNum = num + 1
        }
      }
      code = `BR-${nextNum.toString().padStart(3, "0")}`
    }

    // Check code uniqueness
    const existingCode = await prisma.branch.findUnique({
      where: { code },
    })
    if (existingCode) {
      return errorResponse(`Branch code "${code}" already exists`, 409)
    }

    // If isMain=true, unset any existing main branch
    if (validated.isMain) {
      await prisma.branch.updateMany({
        where: { isMain: true },
        data: { isMain: false },
      })
    }

    const branch = await prisma.branch.create({
      data: {
        code,
        name: validated.name,
        address: validated.address || null,
        phone: validated.phone || null,
        email: validated.email || null,
        isMain: validated.isMain || false,
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.CREATE,
      module: AuditModule.BRANCH,
      targetId: branch.id,
      details: { code, name: validated.name, isMain: validated.isMain || false },
    })

    return jsonResponse({ data: branch }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
