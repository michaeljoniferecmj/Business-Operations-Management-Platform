import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { z } from "zod"

const createDocumentSchema = z.object({
  title: z.string().min(1, "Title is required"),
  category: z.enum(["ID", "CERTIFICATE", "CONTRACT", "RESUME", "COMPLIANCE", "SUPPORTING", "CUSTOM"]),
  fileName: z.string().min(1, "File name is required"),
  fileUrl: z.string().min(1, "File URL is required"),
  fileSize: z.number().optional(),
  issueDate: z.coerce.date().optional(),
  expiryDate: z.coerce.date().optional(),
  notes: z.string().optional(),
})

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    await requirePermission("documents:view")
    const { id } = await params

    const employee = await prisma.employee.findUnique({ where: { id } })
    if (!employee) {
      return errorResponse("Employee not found", 404)
    }

    const documents = await prisma.document.findMany({
      where: { employeeId: id },
      orderBy: { createdAt: "desc" },
    })

    return jsonResponse({ data: documents })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const session = await requirePermission("documents:upload")
    const { id } = await params
    const body = await req.json()
    const validated = createDocumentSchema.parse(body)

    const employee = await prisma.employee.findUnique({ where: { id } })
    if (!employee) {
      return errorResponse("Employee not found", 404)
    }

    const document = await prisma.document.create({
      data: {
        employeeId: id,
        title: validated.title,
        category: validated.category,
        fileName: validated.fileName,
        fileUrl: validated.fileUrl,
        fileSize: validated.fileSize ?? null,
        issueDate: validated.issueDate ?? null,
        expiryDate: validated.expiryDate ?? null,
        notes: validated.notes ?? null,
      },
    })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "CREATE",
        module: "documents",
        targetId: document.id,
        details: {
          employeeId: id,
          employeeName: `${employee.firstName} ${employee.lastName}`,
          title: validated.title,
          category: validated.category,
        },
      },
    })

    return jsonResponse({ data: document }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
