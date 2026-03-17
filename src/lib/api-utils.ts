import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { hasPermission, Permission } from "@/lib/permissions"
import { Role } from "@prisma/client"

export function jsonResponse(data: any, status = 200) {
  return NextResponse.json(data, { status })
}

export function errorResponse(error: string, status = 400) {
  return NextResponse.json({ error }, { status })
}

export async function getAuthSession() {
  const session = await auth()
  if (!session?.user) return null
  return session
}

export async function requireAuth() {
  const session = await getAuthSession()
  if (!session) {
    throw new AuthError("Unauthorized")
  }
  return session
}

export async function requirePermission(permission: Permission) {
  const session = await requireAuth()
  const role = session.user.role as Role
  if (!hasPermission(role, permission)) {
    throw new AuthError("Forbidden", 403)
  }
  return session
}

export class AuthError extends Error {
  status: number
  constructor(message: string, status = 401) {
    super(message)
    this.status = status
  }
}

export function getBranchFilter(session: any): { branchId?: string } {
  const activeBranchId = session?.user?.activeBranchId
  if (!activeBranchId) return {}
  return { branchId: activeBranchId }
}

export function handleApiError(error: unknown) {
  if (error instanceof AuthError) {
    return errorResponse(error.message, error.status)
  }
  console.error("API Error:", error)
  return errorResponse("Internal server error", 500)
}
