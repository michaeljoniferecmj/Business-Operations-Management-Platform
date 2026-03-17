import { prisma } from "@/lib/db"
import { createAuditLog, AuditAction, AuditModule } from "@/lib/audit"
import type { WorkflowRule } from "@prisma/client"

interface ActionDef {
  type: "log" | "email_notify" | "in_app_alert"
  params?: Record<string, any>
}

interface ExecutionResult {
  ruleId: string
  ruleName: string
  result: "SUCCESS" | "FAILED" | "SKIPPED"
  details: Record<string, any>
}

/**
 * Main entry point: evaluates all active rules matching the given trigger type.
 * Queries matching rules, runs the appropriate handler, logs results, and
 * updates lastTriggeredAt.
 */
export async function evaluateWorkflowRules(
  triggerType: string,
  options: { dryRun?: boolean } = {}
): Promise<ExecutionResult[]> {
  const rules = await prisma.workflowRule.findMany({
    where: {
      triggerType: triggerType as any,
      isActive: true,
    },
  })

  const results: ExecutionResult[] = []

  for (const rule of rules) {
    try {
      const result = await evaluateSingleRule(rule, options)
      results.push(result)
    } catch (error) {
      const failResult: ExecutionResult = {
        ruleId: rule.id,
        ruleName: rule.name,
        result: "FAILED",
        details: {
          error: error instanceof Error ? error.message : "Unknown error",
        },
      }
      results.push(failResult)

      if (!options.dryRun) {
        await prisma.workflowLog.create({
          data: {
            ruleId: rule.id,
            result: "FAILED",
            details: failResult.details,
          },
        })
      }
    }
  }

  return results
}

/**
 * Evaluates a single workflow rule: calls the appropriate trigger handler,
 * executes actions, logs the result, and updates the rule timestamp.
 */
async function evaluateSingleRule(
  rule: WorkflowRule,
  options: { dryRun?: boolean } = {}
): Promise<ExecutionResult> {
  const handler = TRIGGER_HANDLERS[rule.triggerType]
  if (!handler) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      result: "FAILED",
      details: { error: `No handler for trigger type: ${rule.triggerType}` },
    }
  }

  const triggerResult = await handler(rule)

  if (!triggerResult.shouldExecute) {
    const skippedResult: ExecutionResult = {
      ruleId: rule.id,
      ruleName: rule.name,
      result: "SKIPPED",
      details: { reason: triggerResult.reason || "No matching data found" },
    }

    if (!options.dryRun) {
      await prisma.workflowLog.create({
        data: {
          ruleId: rule.id,
          result: "SKIPPED",
          details: skippedResult.details,
        },
      })

      await prisma.workflowRule.update({
        where: { id: rule.id },
        data: { lastTriggeredAt: new Date() },
      })
    }

    return skippedResult
  }

  // Execute actions (or simulate in dry run)
  const actions = (rule.actions as unknown as ActionDef[]) || []
  let actionSummary: Record<string, any>

  if (options.dryRun) {
    actionSummary = {
      wouldExecute: actions.map((a) => a.type),
      context: triggerResult.context,
    }
  } else {
    actionSummary = await executeActions(actions, {
      ruleId: rule.id,
      ruleName: rule.name,
      triggerType: rule.triggerType,
      ...triggerResult.context,
    })
  }

  const successResult: ExecutionResult = {
    ruleId: rule.id,
    ruleName: rule.name,
    result: "SUCCESS",
    details: {
      triggerData: triggerResult.context,
      actionsExecuted: actionSummary,
    },
  }

  if (!options.dryRun) {
    await prisma.workflowLog.create({
      data: {
        ruleId: rule.id,
        result: "SUCCESS",
        details: successResult.details,
      },
    })

    await prisma.workflowRule.update({
      where: { id: rule.id },
      data: { lastTriggeredAt: new Date() },
    })
  }

  return successResult
}

// ─── Trigger Handlers ─────────────────────────────────────

interface TriggerResult {
  shouldExecute: boolean
  reason?: string
  context?: Record<string, any>
}

type TriggerHandler = (rule: WorkflowRule) => Promise<TriggerResult>

async function handleLowStock(rule: WorkflowRule): Promise<TriggerResult> {
  const items = await prisma.inventoryItem.findMany({
    where: {
      isActive: true,
      ...(rule.branchId ? { branchId: rule.branchId } : {}),
    },
    select: {
      id: true,
      name: true,
      itemCode: true,
      currentStock: true,
      reorderThreshold: true,
    },
  })

  const lowItems = items.filter((item) => item.currentStock <= item.reorderThreshold)

  if (lowItems.length === 0) {
    return { shouldExecute: false, reason: "No low stock items found" }
  }

  return {
    shouldExecute: true,
    context: {
      lowStockCount: lowItems.length,
      items: lowItems.map((i) => ({
        id: i.id,
        name: i.name,
        itemCode: i.itemCode,
        currentStock: i.currentStock,
        reorderThreshold: i.reorderThreshold,
      })),
    },
  }
}

async function handleAttendanceMissing(rule: WorkflowRule): Promise<TriggerResult> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Get all active employees
  const activeEmployees = await prisma.employee.findMany({
    where: {
      employmentStatus: "ACTIVE",
      ...(rule.branchId ? { branchId: rule.branchId } : {}),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      employeeCode: true,
    },
  })

  // Get employees who have an attendance record for today
  const attendedToday = await prisma.attendanceRecord.findMany({
    where: {
      date: today,
      ...(rule.branchId ? { branchId: rule.branchId } : {}),
    },
    select: {
      employeeId: true,
    },
  })

  const attendedIds = new Set(attendedToday.map((a) => a.employeeId))
  const missingEmployees = activeEmployees.filter((e) => !attendedIds.has(e.id))

  if (missingEmployees.length === 0) {
    return { shouldExecute: false, reason: "All active employees have attendance records for today" }
  }

  return {
    shouldExecute: true,
    context: {
      missingCount: missingEmployees.length,
      totalActive: activeEmployees.length,
      employees: missingEmployees.map((e) => ({
        id: e.id,
        name: `${e.firstName} ${e.lastName}`,
        employeeCode: e.employeeCode,
      })),
    },
  }
}

async function handlePayrollDue(rule: WorkflowRule): Promise<TriggerResult> {
  const today = new Date()
  const sevenDaysFromNow = new Date()
  sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7)

  const draftPeriods = await prisma.payrollPeriod.findMany({
    where: {
      status: "DRAFT",
      endDate: {
        gte: today,
        lte: sevenDaysFromNow,
      },
      ...(rule.branchId ? { branchId: rule.branchId } : {}),
    },
    select: {
      id: true,
      name: true,
      startDate: true,
      endDate: true,
    },
  })

  if (draftPeriods.length === 0) {
    return { shouldExecute: false, reason: "No draft payroll periods due within 7 days" }
  }

  return {
    shouldExecute: true,
    context: {
      periodsCount: draftPeriods.length,
      periods: draftPeriods.map((p) => ({
        id: p.id,
        name: p.name,
        startDate: p.startDate,
        endDate: p.endDate,
      })),
    },
  }
}

async function handleDocumentExpiring(rule: WorkflowRule): Promise<TriggerResult> {
  const today = new Date()
  const thirtyDaysFromNow = new Date()
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30)

  const expiringDocs = await prisma.document.findMany({
    where: {
      expiryDate: {
        gt: today,
        lte: thirtyDaysFromNow,
      },
    },
    select: {
      id: true,
      title: true,
      category: true,
      expiryDate: true,
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeCode: true,
          ...(rule.branchId ? {} : {}),
        },
      },
    },
  })

  // Filter by branch if set on the rule
  const filteredDocs = rule.branchId
    ? await filterDocsByBranch(expiringDocs, rule.branchId)
    : expiringDocs

  if (filteredDocs.length === 0) {
    return { shouldExecute: false, reason: "No documents expiring within 30 days" }
  }

  return {
    shouldExecute: true,
    context: {
      expiringCount: filteredDocs.length,
      documents: filteredDocs.map((d: any) => ({
        id: d.id,
        title: d.title,
        category: d.category,
        expiryDate: d.expiryDate,
        employeeName: `${d.employee.firstName} ${d.employee.lastName}`,
      })),
    },
  }
}

async function filterDocsByBranch(
  docs: Array<{ id: string; employee: { id: string }; [key: string]: any }>,
  branchId: string
) {
  if (docs.length === 0) return docs
  const employeeIds = [...new Set(docs.map((d) => d.employee.id))]
  const branchEmployees = await prisma.employee.findMany({
    where: { id: { in: employeeIds }, branchId },
    select: { id: true },
  })
  const branchEmployeeIds = new Set(branchEmployees.map((e) => e.id))
  return docs.filter((d) => branchEmployeeIds.has(d.employee.id))
}

async function handleLeaveRequested(rule: WorkflowRule): Promise<TriggerResult> {
  const sinceDate = rule.lastTriggeredAt || new Date(Date.now() - 24 * 60 * 60 * 1000)

  const pendingLeaves = await prisma.leaveRequest.findMany({
    where: {
      status: "PENDING",
      createdAt: { gt: sinceDate },
    },
    select: {
      id: true,
      leaveType: true,
      startDate: true,
      endDate: true,
      reason: true,
      createdAt: true,
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeCode: true,
          branchId: true,
        },
      },
    },
  })

  // Filter by branch if set on the rule
  const filteredLeaves = rule.branchId
    ? pendingLeaves.filter((l) => l.employee.branchId === rule.branchId)
    : pendingLeaves

  if (filteredLeaves.length === 0) {
    return { shouldExecute: false, reason: "No new pending leave requests" }
  }

  return {
    shouldExecute: true,
    context: {
      pendingCount: filteredLeaves.length,
      requests: filteredLeaves.map((l) => ({
        id: l.id,
        employeeName: `${l.employee.firstName} ${l.employee.lastName}`,
        leaveType: l.leaveType,
        startDate: l.startDate,
        endDate: l.endDate,
        reason: l.reason,
      })),
    },
  }
}

async function handleDailySchedule(_rule: WorkflowRule): Promise<TriggerResult> {
  // Daily schedule always triggers — it's a general-purpose cron task
  return {
    shouldExecute: true,
    context: {
      triggeredAt: new Date().toISOString(),
      type: "daily_schedule",
    },
  }
}

const TRIGGER_HANDLERS: Record<string, TriggerHandler> = {
  DAILY_SCHEDULE: handleDailySchedule,
  LOW_STOCK: handleLowStock,
  ATTENDANCE_MISSING: handleAttendanceMissing,
  PAYROLL_DUE: handlePayrollDue,
  DOCUMENT_EXPIRING: handleDocumentExpiring,
  LEAVE_REQUESTED: handleLeaveRequested,
}

// ─── Action Executor ──────────────────────────────────────

/**
 * Executes the actions defined on a workflow rule.
 * Each action has a type and optional params.
 */
export async function executeActions(
  actions: ActionDef[],
  context: Record<string, any>
): Promise<Record<string, any>> {
  const executedActions: Array<{ type: string; status: string; details?: any }> = []

  for (const action of actions) {
    try {
      switch (action.type) {
        case "log": {
          await createAuditLog({
            userId: "system",
            action: AuditAction.TRIGGER,
            module: AuditModule.WORKFLOW,
            targetId: context.ruleId,
            details: {
              ruleName: context.ruleName,
              triggerType: context.triggerType,
              actionType: "log",
              context,
              ...(action.params || {}),
            },
          })
          executedActions.push({ type: "log", status: "executed" })
          break
        }

        case "email_notify": {
          const params = action.params || {}
          const recipientIds: string[] = params.recipientIds || []
          const subject = params.subject || `Workflow Alert: ${context.ruleName}`
          const body =
            params.body ||
            `Workflow "${context.ruleName}" was triggered.\n\nTrigger: ${context.triggerType}\n\nDetails: ${JSON.stringify(context, null, 2)}`

          if (recipientIds.length > 0) {
            // Look up employees for recipientAddr
            const employees = await prisma.employee.findMany({
              where: { id: { in: recipientIds } },
              select: { id: true, email: true },
            })

            for (const emp of employees) {
              if (!emp.email) continue
              await prisma.message.create({
                data: {
                  channel: "EMAIL",
                  status: "SENT",
                  subject,
                  body,
                  recipientId: emp.id,
                  recipientAddr: emp.email,
                  sentById: "system",
                  sentAt: new Date(),
                },
              })
            }

            executedActions.push({
              type: "email_notify",
              status: "executed",
              details: { recipientCount: employees.filter((e) => e.email).length },
            })
          } else {
            executedActions.push({
              type: "email_notify",
              status: "skipped",
              details: { reason: "No recipient IDs specified" },
            })
          }
          break
        }

        case "in_app_alert": {
          // For now, log to audit trail as the alert mechanism
          await createAuditLog({
            userId: "system",
            action: AuditAction.TRIGGER,
            module: AuditModule.WORKFLOW,
            targetId: context.ruleId,
            details: {
              alertType: "in_app_alert",
              ruleName: context.ruleName,
              triggerType: context.triggerType,
              message: action.params?.message || `Alert from workflow: ${context.ruleName}`,
              context,
              ...(action.params || {}),
            },
          })
          executedActions.push({ type: "in_app_alert", status: "executed" })
          break
        }

        default: {
          executedActions.push({
            type: action.type,
            status: "unknown_type",
          })
        }
      }
    } catch (error) {
      executedActions.push({
        type: action.type,
        status: "failed",
        details: { error: error instanceof Error ? error.message : "Unknown error" },
      })
    }
  }

  return { actions: executedActions, executedAt: new Date().toISOString() }
}
