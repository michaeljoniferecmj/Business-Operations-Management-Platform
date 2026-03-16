import { Role } from "@prisma/client"

export type Permission =
  | "dashboard:view"
  | "employees:view"
  | "employees:create"
  | "employees:edit"
  | "employees:delete"
  | "documents:view"
  | "documents:upload"
  | "documents:delete"
  | "attendance:view"
  | "attendance:create"
  | "attendance:edit"
  | "inventory:view"
  | "inventory:create"
  | "inventory:edit"
  | "inventory:delete"
  | "inventory:adjust"
  | "sales:view"
  | "sales:create"
  | "sales:edit"
  | "sales:delete"
  | "settings:view"
  | "settings:edit"
  | "users:view"
  | "users:create"
  | "users:edit"
  | "audit-log:view"
  | "payroll:view"
  | "payroll:create"
  | "payroll:approve"
  | "payroll:process"
  | "cash-advances:view"
  | "cash-advances:create"
  | "cash-advances:approve"
  | "kpi:view"
  | "kpi:create"
  | "kpi:edit"
  | "reports:view"
  | "reports:export"

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  OWNER: [
    "dashboard:view",
    "employees:view", "employees:create", "employees:edit", "employees:delete",
    "documents:view", "documents:upload", "documents:delete",
    "attendance:view", "attendance:create", "attendance:edit",
    "inventory:view", "inventory:create", "inventory:edit", "inventory:delete", "inventory:adjust",
    "sales:view", "sales:create", "sales:edit", "sales:delete",
    "settings:view", "settings:edit",
    "users:view", "users:create", "users:edit",
    "audit-log:view",
    "payroll:view", "payroll:create", "payroll:approve", "payroll:process",
    "cash-advances:view", "cash-advances:create", "cash-advances:approve",
    "kpi:view", "kpi:create", "kpi:edit",
    "reports:view", "reports:export",
  ],
  ADMIN: [
    "dashboard:view",
    "employees:view", "employees:create", "employees:edit", "employees:delete",
    "documents:view", "documents:upload", "documents:delete",
    "attendance:view", "attendance:create", "attendance:edit",
    "inventory:view", "inventory:create", "inventory:edit", "inventory:delete", "inventory:adjust",
    "sales:view", "sales:create", "sales:edit", "sales:delete",
    "settings:view", "settings:edit",
    "users:view", "users:create", "users:edit",
    "audit-log:view",
    "payroll:view", "payroll:create", "payroll:approve", "payroll:process",
    "cash-advances:view", "cash-advances:create", "cash-advances:approve",
    "kpi:view", "kpi:create", "kpi:edit",
    "reports:view", "reports:export",
  ],
  HR: [
    "dashboard:view",
    "employees:view", "employees:create", "employees:edit",
    "documents:view", "documents:upload", "documents:delete",
    "attendance:view", "attendance:create", "attendance:edit",
    "kpi:view",
    "reports:view",
  ],
  PAYROLL_STAFF: [
    "dashboard:view",
    "employees:view",
    "attendance:view",
    "payroll:view", "payroll:create", "payroll:process",
    "cash-advances:view", "cash-advances:create",
    "reports:view",
  ],
  INVENTORY_STAFF: [
    "dashboard:view",
    "inventory:view", "inventory:create", "inventory:edit", "inventory:adjust",
  ],
  SALES_MANAGER: [
    "dashboard:view",
    "employees:view",
    "sales:view", "sales:create", "sales:edit", "sales:delete",
    "inventory:view",
    "kpi:view", "kpi:create", "kpi:edit",
    "reports:view",
  ],
  TEAM_LEAD: [
    "dashboard:view",
    "employees:view",
    "attendance:view", "attendance:create",
    "sales:view", "sales:create",
    "kpi:view",
    "reports:view",
  ],
  EMPLOYEE: [
    "dashboard:view",
    "attendance:view",
    "sales:view",
    "cash-advances:view",
  ],
}

export function getPermissions(role: Role): Permission[] {
  return ROLE_PERMISSIONS[role] || []
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return getPermissions(role).includes(permission)
}

export function hasAnyPermission(role: Role, permissions: Permission[]): boolean {
  const rolePerms = getPermissions(role)
  return permissions.some((p) => rolePerms.includes(p))
}
