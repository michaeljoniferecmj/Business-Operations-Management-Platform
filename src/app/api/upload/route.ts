import { NextRequest } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import path from "path"
import { requireAuth, jsonResponse, errorResponse, handleApiError } from "@/lib/api-utils"

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

export async function POST(req: NextRequest) {
  try {
    await requireAuth()

    const formData = await req.formData()
    const file = formData.get("file") as File | null

    if (!file) {
      return errorResponse("No file provided", 400)
    }

    if (file.size > MAX_FILE_SIZE) {
      return errorResponse("File size exceeds maximum of 10MB", 400)
    }

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    const originalName = file.name
    const uniqueFileName = `${Date.now()}-${originalName}`

    const uploadDir = path.join(process.cwd(), "public", "uploads")
    await mkdir(uploadDir, { recursive: true })

    const filePath = path.join(uploadDir, uniqueFileName)
    await writeFile(filePath, buffer)

    return jsonResponse({
      url: `/uploads/${uniqueFileName}`,
      fileName: originalName,
    })
  } catch (error) {
    return handleApiError(error)
  }
}
