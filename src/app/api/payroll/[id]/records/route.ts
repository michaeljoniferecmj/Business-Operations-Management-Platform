import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("payroll:view")
    const { id } = await params

    const period = await prisma.payrollPeriod.findUnique({ where: { id } })
    if (!period) {
      return errorResponse("Payroll period not found", 404)
    }

    const records = await prisma.payrollRecord.findMany({
      where: { periodId: id },
      include: {
        employee: {
          select: {
            firstName: true,
            lastName: true,
            employeeCode: true,
            department: true,
            position: true,
            employmentType: true,
          },
        },
      },
      orderBy: { employee: { lastName: "asc" } },
    })

    return jsonResponse({ data: records })
  } catch (error) {
    return handleApiError(error)
  }
}
