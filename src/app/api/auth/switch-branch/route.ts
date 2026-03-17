import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

const switchBranchSchema = z.object({
  branchId: z.string().nullable(),
})

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("branches:switch")
    const body = await req.json()
    const validated = switchBranchSchema.parse(body)

    // If branchId is provided, validate it exists and is active
    if (validated.branchId) {
      const branch = await prisma.branch.findUnique({
        where: { id: validated.branchId },
      })

      if (!branch) {
        return errorResponse("Branch not found", 404)
      }

      if (!branch.isActive) {
        return errorResponse("Cannot switch to an inactive branch", 400)
      }
    }

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.SWITCH_BRANCH,
      module: AuditModule.BRANCH,
      targetId: validated.branchId || undefined,
      details: {
        fromBranchId: session.user.activeBranchId || null,
        toBranchId: validated.branchId,
      },
    })

    return jsonResponse({
      message: "Branch switched successfully",
      activeBranchId: validated.branchId,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
