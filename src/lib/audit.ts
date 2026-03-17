import { prisma } from "@/lib/db"

interface CreateAuditLogParams {
  userId: string
  action: string
  module: string
  targetId?: string
  details?: Record<string, any>
}

/**
 * Creates an audit log entry for tracking user actions across the platform.
 *
 * Use this whenever a user performs a create, update, delete, or other
 * significant action on a resource. The audit log provides traceability
 * for sensitive business operations.
 *
 * @example
 * await createAuditLog({
 *   userId: session.user.id,
 *   action: "CREATE",
 *   module: "EMPLOYEE",
 *   targetId: newEmployee.id,
 *   details: { firstName: "John", lastName: "Doe" },
 * })
 */
export async function createAuditLog(params: CreateAuditLogParams) {
  const { userId, action, module, targetId, details } = params

  try {
    const log = await prisma.auditLog.create({
      data: {
        userId,
        action,
        module,
        targetId: targetId ?? null,
        details: details ?? undefined,
      },
    })

    return log
  } catch (error) {
    // Audit logging should never break the main operation.
    // Log the failure to the server console so it can be investigated,
    // but do not throw — the business action should still succeed.
    console.error("[AUDIT LOG] Failed to create audit log entry:", error)
    return null
  }
}

/**
 * Standard action labels for consistent audit trail naming.
 */
export const AuditAction = {
  CREATE: "CREATE",
  UPDATE: "UPDATE",
  DELETE: "DELETE",
  LOGIN: "LOGIN",
  LOGOUT: "LOGOUT",
  UPLOAD: "UPLOAD",
  DOWNLOAD: "DOWNLOAD",
  ADJUST: "ADJUST",
  APPROVE: "APPROVE",
  REJECT: "REJECT",
  COMPUTE: "COMPUTE",
  FINALIZE: "FINALIZE",
  DISBURSE: "DISBURSE",
  PROCESS: "PROCESS",
  SEND: "SEND",
  BULK_SEND: "BULK_SEND",
  CANCEL: "CANCEL",
  REQUEST: "REQUEST",
  SWITCH_BRANCH: "SWITCH_BRANCH",
  TRIGGER: "TRIGGER",
} as const

/**
 * Standard module labels for consistent audit trail naming.
 */
export const AuditModule = {
  EMPLOYEE: "EMPLOYEE",
  DOCUMENT: "DOCUMENT",
  ATTENDANCE: "ATTENDANCE",
  INVENTORY: "INVENTORY",
  SALE: "SALE",
  USER: "USER",
  SETTINGS: "SETTINGS",
  AUTH: "AUTH",
  PAYROLL: "PAYROLL",
  CASH_ADVANCE: "CASH_ADVANCE",
  KPI: "KPI",
  REPORT: "REPORT",
  MESSAGE: "MESSAGE",
  MESSAGE_TEMPLATE: "MESSAGE_TEMPLATE",
  MESSAGE_BATCH: "MESSAGE_BATCH",
  AI_ASSISTANT: "AI_ASSISTANT",
  BRANCH: "BRANCH",
  LEAVE_REQUEST: "LEAVE_REQUEST",
  SELF_SERVICE: "SELF_SERVICE",
  WORKFLOW: "WORKFLOW",
  ANALYTICS: "ANALYTICS",
} as const
