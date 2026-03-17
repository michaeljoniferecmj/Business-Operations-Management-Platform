import { z } from "zod"

export const createMessageSchema = z
  .object({
    channel: z.enum(["EMAIL", "SMS"], {
      error: "Channel must be EMAIL or SMS",
    }),
    subject: z.string().max(200, "Subject must be 200 characters or fewer").optional(),
    body: z.string().min(1, "Message body is required").max(5000, "Message body must be 5000 characters or fewer"),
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

export type CreateMessageInput = z.infer<typeof createMessageSchema>

export const createBulkMessageSchema = z
  .object({
    channel: z.enum(["EMAIL", "SMS"], {
      error: "Channel must be EMAIL or SMS",
    }),
    subject: z.string().max(200, "Subject must be 200 characters or fewer").optional(),
    body: z.string().min(1, "Message body is required").max(5000, "Message body must be 5000 characters or fewer"),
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

export type CreateBulkMessageInput = z.infer<typeof createBulkMessageSchema>

export const createTemplateSchema = z.object({
  name: z.string().min(1, "Template name is required").max(100, "Template name must be 100 characters or fewer"),
  channel: z.enum(["EMAIL", "SMS"], {
    error: "Channel must be EMAIL or SMS",
  }),
  subject: z.string().max(200, "Subject must be 200 characters or fewer").optional(),
  body: z.string().min(1, "Template body is required").max(5000, "Template body must be 5000 characters or fewer"),
  variables: z.array(z.string()).optional(),
})

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>

export const updateTemplateSchema = z.object({
  name: z.string().min(1, "Template name is required").max(100, "Template name must be 100 characters or fewer").optional(),
  channel: z.enum(["EMAIL", "SMS"], {
    error: "Channel must be EMAIL or SMS",
  }).optional(),
  subject: z.string().max(200, "Subject must be 200 characters or fewer").optional(),
  body: z.string().min(1, "Template body is required").max(5000, "Template body must be 5000 characters or fewer").optional(),
  variables: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
})

export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>
