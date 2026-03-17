import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import { z } from "zod"

const createBulkMessageSchema = z
  .object({
    channel: z.enum(["EMAIL", "SMS"], {
      error: "Channel must be EMAIL or SMS",
    }),
    subject: z.string().max(200).optional(),
    body: z.string().min(1, "Message body is required").max(5000),
    recipientIds: z
      .array(z.string().min(1))
      .min(1, "At least one recipient is required"),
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

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("messaging:bulk-send")
    const body = await req.json()
    const validated = createBulkMessageSchema.parse(body)

    // Look up all employees
    const employees = await prisma.employee.findMany({
      where: { id: { in: validated.recipientIds } },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true },
    })

    if (employees.length === 0) {
      return errorResponse("No valid employees found", 404)
    }

    // Check each employee has the needed contact info
    const errors: string[] = []
    const validRecipients: Array<{
      id: string
      firstName: string
      lastName: string
      addr: string
    }> = []

    for (const emp of employees) {
      if (validated.channel === "EMAIL") {
        if (!emp.email) {
          errors.push(`${emp.firstName} ${emp.lastName} has no email address`)
        } else {
          validRecipients.push({
            id: emp.id,
            firstName: emp.firstName,
            lastName: emp.lastName,
            addr: emp.email,
          })
        }
      } else {
        if (!emp.phone) {
          errors.push(`${emp.firstName} ${emp.lastName} has no phone number`)
        } else {
          validRecipients.push({
            id: emp.id,
            firstName: emp.firstName,
            lastName: emp.lastName,
            addr: emp.phone,
          })
        }
      }
    }

    if (validRecipients.length === 0) {
      return errorResponse(
        `None of the selected employees have a valid ${validated.channel === "EMAIL" ? "email address" : "phone number"}`,
        422
      )
    }

    // Validate template if provided
    if (validated.templateId) {
      const template = await prisma.messageTemplate.findUnique({
        where: { id: validated.templateId },
      })
      if (!template) {
        return errorResponse("Message template not found", 404)
      }
    }

    // Create batch and messages in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const batch = await tx.messageBatch.create({
        data: {
          channel: validated.channel,
          subject: validated.subject || null,
          totalCount: validRecipients.length,
          sentCount: validRecipients.length,
          failedCount: 0,
          status: "SENT",
          createdById: session.user.id,
        },
      })

      // Create individual messages — all marked SENT for demo
      const messageData = validRecipients.map((r) => ({
        channel: validated.channel as "EMAIL" | "SMS",
        status: "SENT" as const,
        subject: validated.subject || null,
        body: validated.body,
        recipientId: r.id,
        recipientAddr: r.addr,
        templateId: validated.templateId || null,
        sentById: session.user.id,
        batchId: batch.id,
        sentAt: new Date(),
      }))

      await tx.message.createMany({ data: messageData })

      return batch
    })

    await createAuditLog({
      userId: session.user.id,
      action: AuditAction.BULK_SEND,
      module: AuditModule.MESSAGE_BATCH,
      targetId: result.id,
      details: {
        channel: validated.channel,
        totalRecipients: validRecipients.length,
        skippedRecipients: errors.length,
        skippedReasons: errors.length > 0 ? errors : undefined,
      },
    })

    return jsonResponse(
      {
        data: result,
        skipped: errors.length > 0 ? errors : undefined,
      },
      201
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
