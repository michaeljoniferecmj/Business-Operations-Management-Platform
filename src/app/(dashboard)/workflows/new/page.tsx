"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useQuery, useMutation } from "@tanstack/react-query"
import { Loader2, Plus, Trash2 } from "lucide-react"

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

export default function NewWorkflowPage() {
  const router = useRouter()

  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [triggerType, setTriggerType] = useState("")
  const [branchId, setBranchId] = useState("")
  const [isActive, setIsActive] = useState(true)
  const [conditions, setConditions] = useState<ConditionRow[]>([])
  const [actions, setActions] = useState<ActionRow[]>([{ type: "log", params: "" }])

  const { data: branchesData } = useQuery({
    queryKey: ["branches-list"],
    queryFn: async () => {
      const res = await fetch("/api/branches")
      if (!res.ok) throw new Error("Failed to fetch branches")
      return res.json()
    },
  })

  const branches = branchesData?.data || []

  const createMutation = useMutation({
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
        isActive,
      }
      if (branchId) {
        payload.branchId = branchId
      }

      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to create workflow rule")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Workflow rule created")
      router.push("/workflows")
    },
    onError: (err: Error) => {
      toast.error(err.message)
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    // Validate action params JSON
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

    createMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <PageHeader title="New Workflow Rule" description="Create an automated workflow trigger and action" />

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
                placeholder="e.g., Low Stock Alert for Main Branch"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Optional description of this rule..."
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

        <div className="flex gap-3">
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Rule
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}
