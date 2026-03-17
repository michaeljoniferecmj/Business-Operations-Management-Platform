import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

const createMessageSchema = z
  .object({
    channel: z.enum(["EMAIL", "SMS"], {
      error: "Channel must be EMAIL or SMS",
    }),
    subject: z.string().max(200).optional(),
    body: z.string().min(1, "Message body is required").max(5000),
    recipientId: z.string().min(1, "Recipient is required"),
    templateId: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.channel === "EMAIL" && (!data.subject || data.subject.trim() === "")) {
        return false
      }
      return true
    },
    {
      message: "Subject is required for email messages",
      path: ["subject"],
    }
  )

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("messaging:view")
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10")
    const channel = searchParams.get("channel") || ""
    const status = searchParams.get("status") || ""

    const where: any = {}
    if (channel) {
      where.channel = channel
    }
    if (status) {
      where.status = status
    }

    const [data, total] = await Promise.all([
      prisma.message.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          recipient: { select: { firstName: true, lastName: true, employeeCode: true } },
          sentBy: { select: { name: true } },
        },
      }),
      prisma.message.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("messaging:send")
    const body = await req.json()
    const validated = createMessageSchema.parse(body)

    // Look up the employee to get contact info
    const employee = await prisma.employee.findUnique({
      where: { id: validated.recipientId },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true },
    })

    if (!employee) {
      return errorResponse("Employee not found", 404)
    }

    // Determine recipient address based on channel
    let recipientAddr = ""
    if (validated.channel === "EMAIL") {
      if (!employee.email) {
        return errorResponse(
          `${employee.firstName} ${employee.lastName} does not have an email address on file`,
          422
        )
      }
      recipientAddr = employee.email
    } else {
      if (!employee.phone) {
        return errorResponse(
          `${employee.firstName} ${employee.lastName} does not have a phone number on file`,
          422
        )
      }
      recipientAddr = employee.phone
    }

    // Validate template exists if provided
    if (validated.templateId) {
      const template = await prisma.messageTemplate.findUnique({
        where: { id: validated.templateId },
      })
      if (!template) {
        return errorResponse("Message template not found", 404)
      }
    }

    // Create and immediately mark as SENT for demo purposes
    const message = await prisma.message.create({
      data: {
        channel: validated.channel,
        status: "SENT",
        subject: validated.subject || null,
        body: validated.body,
        recipientId: validated.recipientId,
        recipientAddr,
        templateId: validated.templateId || null,
        sentById: session.user.id,
        sentAt: new Date(),
      },
      include: {
        recipient: { select: { firstName: true, lastName: true } },
      },
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.SEND,
      module: AuditModule.MESSAGE,
      targetId: message.id,
      details: {
        channel: validated.channel,
        recipientName: `${employee.firstName} ${employee.lastName}`,
        recipientAddr,
      },
    })

    return jsonResponse({ data: message }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
