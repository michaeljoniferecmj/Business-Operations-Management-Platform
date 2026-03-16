import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { z } from "zod"

const updateSettingsSchema = z.record(z.string(), z.string())

export async function GET(req: NextRequest) {
  try {
    await requirePermission("settings:view")

    const settings = await prisma.setting.findMany()

    const settingsObject: Record<string, string> = {}
    for (const setting of settings) {
      settingsObject[setting.key] = setting.value
    }

    return jsonResponse({ data: settingsObject })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await requirePermission("settings:edit")
    const body = await req.json()
    const validated = updateSettingsSchema.parse(body)

    const keys = Object.keys(validated)
    if (keys.length === 0) {
      return errorResponse("No settings provided", 400)
    }

    const upsertPromises = keys.map((key) =>
      prisma.setting.upsert({
        where: { key },
        update: { value: validated[key] },
        create: { key, value: validated[key] },
      })
    )

    await Promise.all(upsertPromises)

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "UPDATE",
        module: "settings",
        details: { updatedKeys: keys },
      },
    })

    // Return the full updated settings object
    const settings = await prisma.setting.findMany()
    const settingsObject: Record<string, string> = {}
    for (const setting of settings) {
      settingsObject[setting.key] = setting.value
    }

    return jsonResponse({ data: settingsObject })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
