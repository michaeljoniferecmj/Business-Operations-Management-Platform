import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse } from "@/lib/api-utils"
import { evaluateWorkflowRules } from "@/lib/workflow-engine"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("workflows:edit")
    const { id } = await params

    const rule = await prisma.workflowRule.findUnique({ where: { id } })
    if (!rule) {
      return errorResponse("Workflow rule not found", 404)
    }

    // Run evaluation in dry-run mode for all rules of this trigger type,
    // then filter to the specific rule we want to test
    const allResults = await evaluateWorkflowRules(rule.triggerType, { dryRun: true })
    const result = allResults.find((r) => r.ruleId === id)

    if (!result) {
      // Rule wasn't picked up (maybe it's inactive), simulate a direct test
      return jsonResponse({
        data: {
          ruleId: id,
          ruleName: rule.name,
          result: "SKIPPED",
          details: {
            reason: rule.isActive
              ? "Rule did not produce results during dry run"
              : "Rule is currently inactive",
          },
        },
      })
    }

    return jsonResponse({ data: result })
  } catch (error) {
    return handleApiError(error)
  }
}
