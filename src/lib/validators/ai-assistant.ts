import { z } from "zod"

export const sendMessageSchema = z.object({
  message: z
    .string()
    .min(1, "Message is required")
    .max(2000, "Message must be 2000 characters or fewer"),
  conversationId: z
    .string()
    .optional(),
})

export type SendMessageInput = z.infer<typeof sendMessageSchema>
