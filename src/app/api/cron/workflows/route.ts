import { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { evaluateWorkflowRules } from "@/lib/workflow-engine"

const TRIGGER_TYPES = [
  "DAILY_SCHEDULE",
  "LOW_STOCK",
  "ATTENDANCE_MISSING",
  "PAYROLL_DUE",
  "DOCUMENT_EXPIRING",
] as const

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization")
  const cronSecret = process.env.CRON_SECRET

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const summary: Record<string, { total: number; success: number; failed: number; skipped: number }> = {}

  for (const triggerType of TRIGGER_TYPES) {
    try {
      const results = await evaluateWorkflowRules(triggerType)
      summary[triggerType] = {
        total: results.length,
        success: results.filter((r) => r.result === "SUCCESS").length,
        failed: results.filter((r) => r.result === "FAILED").length,
        skipped: results.filter((r) => r.result === "SKIPPED").length,
      }
    } catch (error) {
      summary[triggerType] = {
        total: 0,
        success: 0,
        failed: 1,
        skipped: 0,
      }
    }
  }

  return NextResponse.json({
    message: "Workflow cron completed",
    timestamp: new Date().toISOString(),
    summary,
  })
}
