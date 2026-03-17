"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { PageSkeleton } from "@/components/shared/loading-skeleton"

const TRIGGER_LABELS: Record<string, string> = {
  DAILY_SCHEDULE: "Daily Schedule",
  LOW_STOCK: "Low Stock Alert",
  ATTENDANCE_MISSING: "Missing Attendance",
  PAYROLL_DUE: "Payroll Due",
  DOCUMENT_EXPIRING: "Document Expiring",
  LEAVE_REQUESTED: "Leave Requested",
}

export default function WorkflowsPage() {
  const [triggerFilter, setTriggerFilter] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["workflows", triggerFilter],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (triggerFilter) params.set("triggerType", triggerFilter)
      const res = await fetch(`/api/workflows?${params}`)
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
  })

  const rules = data?.data || []

  if (isLoading) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <PageHeader title="Workflow Automation" description="Manage automated workflow rules and triggers">
        <Button render={<Link href="/workflows/new" />}>
          <Plus className="mr-2 h-4 w-4" /> New Rule
        </Button>
      </PageHeader>

      <div className="flex items-center gap-3">
        <Select
          value={triggerFilter || "all"}
          onValueChange={(v) => {
            if (v === null) return
            setTriggerFilter(v === "all" ? "" : v)
          }}
        >
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All Triggers" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Triggers</SelectItem>
            <SelectItem value="DAILY_SCHEDULE">Daily Schedule</SelectItem>
            <SelectItem value="LOW_STOCK">Low Stock Alert</SelectItem>
            <SelectItem value="ATTENDANCE_MISSING">Missing Attendance</SelectItem>
            <SelectItem value="PAYROLL_DUE">Payroll Due</SelectItem>
            <SelectItem value="DOCUMENT_EXPIRING">Document Expiring</SelectItem>
            <SelectItem value="LEAVE_REQUESTED">Leave Requested</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Trigger Type</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Active</TableHead>
              <TableHead>Last Triggered</TableHead>
              <TableHead>Logs</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rules.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No workflow rules found
                </TableCell>
              </TableRow>
            ) : (
              rules.map((rule: any) => (
                <TableRow key={rule.id}>
                  <TableCell className="font-medium">{rule.name}</TableCell>
                  <TableCell className="text-sm">
                    {TRIGGER_LABELS[rule.triggerType] || rule.triggerType}
                  </TableCell>
                  <TableCell className="text-sm">
                    {rule.branch?.name || "All"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={rule.isActive ? "default" : "secondary"}
                      className={rule.isActive ? "bg-emerald-600 text-white" : ""}
                    >
                      {rule.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {rule.lastTriggeredAt
                      ? formatDistanceToNow(new Date(rule.lastTriggeredAt), { addSuffix: true })
                      : "Never"}
                  </TableCell>
                  <TableCell className="text-sm">{rule._count?.logs || 0}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" render={<Link href={`/workflows/${rule.id}`} />}>
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
