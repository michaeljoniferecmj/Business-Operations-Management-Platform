import { writeFile, unlink, mkdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads")
const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB
const PUBLIC_URL_PREFIX = "/uploads"

/**
 * Ensures the upload directory exists. Called before every write so that
 * the app never fails because the folder was deleted at runtime.
 */
async function ensureUploadDir(): Promise<void> {
  if (!existsSync(UPLOAD_DIR)) {
    await mkdir(UPLOAD_DIR, { recursive: true })
  }
}

/**
 * Generates a unique filename by prepending a timestamp and random suffix
 * to the original filename. This prevents overwrites when two files share
 * the same name.
 */
function generateUniqueFilename(originalName: string): string {
  const timestamp = Date.now()
  const randomSuffix = Math.random().toString(36).substring(2, 8)
  const ext = path.extname(originalName)
  const baseName = path
    .basename(originalName, ext)
    .replace(/[^a-zA-Z0-9_-]/g, "_") // sanitize
  return `${timestamp}-${randomSuffix}-${baseName}${ext}`
}

/**
 * Uploads a file to the local filesystem under public/uploads/.
 *
 * Accepts either a Web API `File` object (from form data in Next.js route
 * handlers) or a raw `Buffer` paired with a filename.
 *
 * Returns the public URL path and the generated filename so callers can
 * store them in the database.
 *
 * This function is intentionally kept behind a simple interface so that it
 * can be swapped for an S3 / cloud storage implementation later without
 * changing any call sites.
 */
export async function uploadFile(
  file: File | { buffer: Buffer; originalName: string }
): Promise<{ url: string; fileName: string }> {
  let buffer: Buffer
  let originalName: string

  if (file instanceof File) {
    // Web API File from Next.js route handler formData()
    const arrayBuffer = await file.arrayBuffer()
    buffer = Buffer.from(arrayBuffer)
    originalName = file.name
  } else {
    buffer = file.buffer
    originalName = file.originalName
  }

  // Validate file size
  if (buffer.length > MAX_FILE_SIZE) {
    throw new Error(
      `File size exceeds the maximum allowed size of ${MAX_FILE_SIZE / (1024 * 1024)}MB.`
    )
  }

  if (buffer.length === 0) {
    throw new Error("File is empty.")
  }

  await ensureUploadDir()

  const fileName = generateUniqueFilename(originalName)
  const filePath = path.join(UPLOAD_DIR, fileName)

  await writeFile(filePath, buffer)

  const url = `${PUBLIC_URL_PREFIX}/${fileName}`

  return { url, fileName }
}

/**
 * Deletes a previously uploaded file from the local filesystem.
 *
 * Accepts the public URL path (e.g. "/uploads/1234-abc-report.pdf") that
 * was returned by `uploadFile`. Silently succeeds if the file has already
 * been removed — this matches the eventual-consistency behavior of cloud
 * storage and avoids breaking delete flows.
 */
export async function deleteFile(fileUrl: string): Promise<void> {
  // Extract filename from the public URL path
  const fileName = fileUrl.replace(`${PUBLIC_URL_PREFIX}/`, "")

  if (!fileName || fileName.includes("..") || fileName.includes("/")) {
    throw new Error("Invalid file URL.")
  }

  const filePath = path.join(UPLOAD_DIR, fileName)

  try {
    await unlink(filePath)
  } catch (error: any) {
    // File already gone — treat as success
    if (error.code === "ENOENT") {
      return
    }
    throw error
  }
}
