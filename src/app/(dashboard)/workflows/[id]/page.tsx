"use client"

import { useState, useEffect, Fragment } from "react"
import { useParams, useRouter } from "next/navigation"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { format, formatDistanceToNow } from "date-fns"
import { ArrowLeft, Loader2, Play, Plus, Trash2, ChevronDown, ChevronRight } from "lucide-react"
import Link from "next/link"

import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { StatusBadge } from "@/components/shared/status-badge"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { toast } from "sonner"

const TRIGGER_OPTIONS = [
  { value: "DAILY_SCHEDULE", label: "Daily Schedule" },
  { value: "LOW_STOCK", label: "Low Stock Alert" },
  { value: "ATTENDANCE_MISSING", label: "Missing Attendance" },
  { value: "PAYROLL_DUE", label: "Payroll Due" },
  { value: "DOCUMENT_EXPIRING", label: "Document Expiring" },
  { value: "LEAVE_REQUESTED", label: "Leave Requested" },
]

const OPERATOR_OPTIONS = [
  { value: "equals", label: "Equals" },
  { value: "less_than", label: "Less Than" },
  { value: "greater_than", label: "Greater Than" },
  { value: "contains", label: "Contains" },
]

const ACTION_TYPE_OPTIONS = [
  { value: "log", label: "Log to Audit" },
  { value: "email_notify", label: "Email Notification" },
  { value: "in_app_alert", label: "In-App Alert" },
]

interface ConditionRow {
  field: string
  operator: string
  value: string
}

interface ActionRow {
  type: string
  params: string
}

export default function WorkflowDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()

  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [triggerType, setTriggerType] = useState("")
  const [branchId, setBranchId] = useState("")
  const [isActive, setIsActive] = useState(true)
  const [conditions, setConditions] = useState<ConditionRow[]>([])
  const [actions, setActions] = useState<ActionRow[]>([])
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [testResultOpen, setTestResultOpen] = useState(false)
  const [testResult, setTestResult] = useState<any>(null)
  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set())
  const [initialized, setInitialized] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ["workflow-rule", id],
    queryFn: async () => {
      const res = await fetch(`/api/workflows/${id}`)
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
  })

  const { data: branchesData } = useQuery({
    queryKey: ["branches-list"],
    queryFn: async () => {
      const res = await fetch("/api/branches")
      if (!res.ok) throw new Error("Failed to fetch branches")
      return res.json()
    },
  })

  const branches = branchesData?.data || []

  // Populate form when data loads
  useEffect(() => {
    if (data?.data && !initialized) {
      const rule = data.data
      setName(rule.name)
      setDescription(rule.description || "")
      setTriggerType(rule.triggerType)
      setBranchId(rule.branchId || "")
      setIsActive(rule.isActive)

      const rawConditions = (rule.conditions || []) as ConditionRow[]
      setConditions(
        rawConditions.map((c: any) => ({
          field: c.field || "",
          operator: c.operator || "equals",
          value: c.value || "",
        }))
      )

      const rawActions = (rule.actions || []) as Array<{ type: string; params?: any }>
      setActions(
        rawActions.map((a: any) => ({
          type: a.type || "log",
          params: a.params ? JSON.stringify(a.params, null, 2) : "",
        }))
      )

      setInitialized(true)
    }
  }, [data, initialized])

  const updateMutation = useMutation({
    mutationFn: async () => {
      const payload: any = {
        name,
        description: description || undefined,
        triggerType,
        conditions,
        actions: actions.map((a) => ({
          type: a.type,
          params: a.params.trim() ? JSON.parse(a.params) : undefined,
        })),
        branchId: branchId || undefined,
        isActive,
      }

      const res = await fetch(`/api/workflows/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to update")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Workflow rule updated")
      queryClient.invalidateQueries({ queryKey: ["workflow-rule", id] })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const testMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/workflows/${id}/test`, { method: "POST" })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Test run failed")
      }
      return res.json()
    },
    onSuccess: (d) => {
      setTestResult(d.data)
      setTestResultOpen(true)
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/workflows/${id}`, { method: "DELETE" })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to delete")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Workflow rule deleted")
      router.push("/workflows")
    },
    onError: (err: Error) => {
      toast.error(err.message)
      setShowDeleteConfirm(false)
    },
  })

  const addCondition = () => {
    setConditions((prev) => [...prev, { field: "", operator: "equals", value: "" }])
  }

  const removeCondition = (index: number) => {
    setConditions((prev) => prev.filter((_, i) => i !== index))
  }

  const updateCondition = (index: number, key: keyof ConditionRow, val: string) => {
    setConditions((prev) =>
      prev.map((c, i) => (i === index ? { ...c, [key]: val } : c))
    )
  }

  const addAction = () => {
    setActions((prev) => [...prev, { type: "log", params: "" }])
  }

  const removeAction = (index: number) => {
    setActions((prev) => prev.filter((_, i) => i !== index))
  }

  const updateAction = (index: number, key: keyof ActionRow, val: string) => {
    setActions((prev) =>
      prev.map((a, i) => (i === index ? { ...a, [key]: val } : a))
    )
  }

  const toggleLogExpand = (logId: string) => {
    setExpandedLogs((prev) => {
      const next = new Set(prev)
      if (next.has(logId)) {
        next.delete(logId)
      } else {
        next.add(logId)
      }
      return next
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    for (const action of actions) {
      if (action.params.trim()) {
        try {
          JSON.parse(action.params)
        } catch {
          toast.error("Invalid JSON in action params")
          return
        }
      }
    }

    updateMutation.mutate()
  }

  if (isLoading) return <PageSkeleton />

  const rule = data?.data
  if (!rule) return <div className="p-6">Workflow rule not found</div>

  return (
    <div className="space-y-6">
      <PageHeader title={rule.name} description={rule.description || "Workflow rule details"}>
        <Button variant="outline" render={<Link href="/workflows" />}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
      </PageHeader>

      <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl">
        <Card>
          <CardHeader>
            <CardTitle>Rule Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Trigger Type</Label>
                <Select
                  value={triggerType || "placeholder"}
                  onValueChange={(v) => {
                    if (v === null || v === "placeholder") return
                    setTriggerType(v)
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select trigger..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="placeholder" disabled>Select trigger...</SelectItem>
                    {TRIGGER_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Branch</Label>
                <Select
                  value={branchId || "all"}
                  onValueChange={(v) => {
                    if (v === null) return
                    setBranchId(v === "all" ? "" : v)
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All Branches" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {branches.map((b: any) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Checkbox
                id="isActive"
                checked={isActive}
                onCheckedChange={(checked) => setIsActive(checked === true)}
              />
              <Label htmlFor="isActive" className="cursor-pointer">Active</Label>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Conditions</CardTitle>
              <Button type="button" variant="outline" size="sm" onClick={addCondition}>
                <Plus className="mr-1 h-4 w-4" /> Add Condition
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {conditions.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No conditions defined. The rule will trigger based on the trigger type alone.
              </p>
            )}
            {conditions.map((cond, i) => (
              <div key={i} className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Field</Label>
                  <Input
                    placeholder="e.g., currentStock"
                    value={cond.field}
                    onChange={(e) => updateCondition(i, "field", e.target.value)}
                    required
                  />
                </div>
                <div className="w-[140px] space-y-1">
                  <Label className="text-xs">Operator</Label>
                  <Select
                    value={cond.operator}
                    onValueChange={(v) => {
                      if (v === null) return
                      updateCondition(i, "operator", v)
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {OPERATOR_OPTIONS.map((op) => (
                        <SelectItem key={op.value} value={op.value}>
                          {op.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Value</Label>
                  <Input
                    placeholder="e.g., 10"
                    value={cond.value}
                    onChange={(e) => updateCondition(i, "value", e.target.value)}
                    required
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => removeCondition(i)}
                  className="shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Actions</CardTitle>
              <Button type="button" variant="outline" size="sm" onClick={addAction}>
                <Plus className="mr-1 h-4 w-4" /> Add Action
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {actions.length === 0 && (
              <p className="text-sm text-muted-foreground">
                At least one action is required.
              </p>
            )}
            {actions.map((action, i) => (
              <div key={i} className="space-y-2 rounded-md border p-3">
                <div className="flex items-end gap-2">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs">Action Type</Label>
                    <Select
                      value={action.type}
                      onValueChange={(v) => {
                        if (v === null) return
                        updateAction(i, "type", v)
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ACTION_TYPE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => removeAction(i)}
                    disabled={actions.length <= 1}
                    className="shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Params (JSON, optional)</Label>
                  <Textarea
                    placeholder='e.g., {"recipientIds": ["..."], "subject": "Alert"}'
                    value={action.params}
                    onChange={(e) => updateAction(i, "params", e.target.value)}
                    rows={2}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => testMutation.mutate()}
            disabled={testMutation.isPending}
          >
            {testMutation.isPending
              ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              : <Play className="mr-2 h-4 w-4" />
            }
            Test Run
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => setShowDeleteConfirm(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" /> Delete
          </Button>
        </div>
      </form>

      {/* Execution Logs */}
      {rule.logs && rule.logs.length > 0 && (
        <Card className="max-w-3xl">
          <CardHeader>
            <CardTitle>Execution History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8"></TableHead>
                    <TableHead>Triggered At</TableHead>
                    <TableHead>Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rule.logs.map((log: any) => (
                    <Fragment key={log.id}>
                      <TableRow
                        className="cursor-pointer"
                        onClick={() => toggleLogExpand(log.id)}
                      >
                        <TableCell className="w-8">
                          {expandedLogs.has(log.id)
                            ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            : <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          }
                        </TableCell>
                        <TableCell className="text-sm">
                          <span title={format(new Date(log.triggeredAt), "PPpp")}>
                            {formatDistanceToNow(new Date(log.triggeredAt), { addSuffix: true })}
                          </span>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={log.result} />
                        </TableCell>
                      </TableRow>
                      {expandedLogs.has(log.id) && (
                        <TableRow>
                          <TableCell colSpan={3} className="bg-muted/50 p-4">
                            <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded bg-background p-3 text-xs font-mono">
                              {JSON.stringify(log.details, null, 2)}
                            </pre>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Test Result Dialog */}
      <Dialog open={testResultOpen} onOpenChange={setTestResultOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Test Run Results</DialogTitle>
          </DialogHeader>
          {testResult && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Result:</span>
                <StatusBadge status={testResult.result} />
              </div>
              <div>
                <span className="text-sm font-medium">Details:</span>
                <pre className="mt-1 max-h-80 overflow-auto whitespace-pre-wrap rounded bg-muted p-3 text-xs font-mono">
                  {JSON.stringify(testResult.details, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        title="Delete Workflow Rule"
        description="This will permanently delete this workflow rule and all its execution logs. This cannot be undone."
        confirmText="Delete"
        variant="destructive"
        onConfirm={() => deleteMutation.mutate()}
        isLoading={deleteMutation.isPending}
      />
    </div>
  )
}
