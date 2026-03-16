"use client"

import { useCurrentUser } from "./use-current-user"
import { Permission, hasPermission, hasAnyPermission, getPermissions } from "@/lib/permissions"
import { Role } from "@prisma/client"

export function usePermissions() {
  const { user } = useCurrentUser()
  const role = user?.role as Role | undefined

  return {
    can: (permission: Permission) => {
      if (!role) return false
      return hasPermission(role, permission)
    },
    canAny: (permissions: Permission[]) => {
      if (!role) return false
      return hasAnyPermission(role, permissions)
    },
    permissions: role ? getPermissions(role) : [],
    role,
  }
}
