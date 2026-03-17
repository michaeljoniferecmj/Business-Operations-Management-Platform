import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

const createTemplateSchema = z.object({
  name: z.string().min(1, "Template name is required").max(100),
  channel: z.enum(["EMAIL", "SMS"], {
    error: "Channel must be EMAIL or SMS",
  }),
  subject: z.string().max(200).optional(),
  body: z.string().min(1, "Template body is required").max(5000),
  variables: z.array(z.string()).optional(),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("messaging:view")
    const { searchParams } = new URL(req.url)

    const channel = searchParams.get("channel") || ""

    const where: any = {}
    if (channel) {
      where.channel = channel
    }

    const data = await prisma.messageTemplate.findMany({
      where,
      orderBy: { name: "asc" },
    })

    return jsonResponse({ data })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("messaging:templates")
    const body = await req.json()
    const validated = createTemplateSchema.parse(body)

    const template = await prisma.messageTemplate.create({
      data: {
        name: validated.name,
        channel: validated.channel,
        subject: validated.subject || null,
        body: validated.body,
        variables: validated.variables || [],
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.CREATE,
      module: AuditModule.MESSAGE_TEMPLATE,
      targetId: template.id,
      details: { name: validated.name, channel: validated.channel },
    })

    return jsonResponse({ data: template }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
