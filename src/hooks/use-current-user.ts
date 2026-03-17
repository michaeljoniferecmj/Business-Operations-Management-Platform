"use client"

import { useSession } from "next-auth/react"
import { Role } from "@prisma/client"

export function useCurrentUser() {
  const { data: session, status, update } = useSession()

  return {
    user: session?.user
      ? {
          id: session.user.id,
          name: session.user.name ?? "",
          email: session.user.email ?? "",
          role: session.user.role as Role,
          employeeId: session.user.employeeId,
          activeBranchId: session.user.activeBranchId,
        }
      : null,
    isLoading: status === "loading",
    isAuthenticated: status === "authenticated",
    updateSession: update,
  }
}
