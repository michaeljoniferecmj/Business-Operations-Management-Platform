"use client"

import { useState } from "react"
import { useParams } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { ArrowLeft, Download } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { usePermissions } from "@/hooks/use-permissions"
import type { Permission } from "@/lib/permissions"

const REPORT_CONFIG: Record<string, {
  title: string
  permission: Permission
  hasDateFilter?: boolean
}> = {
  "employee-directory": { title: "Employee Directory", permission: "employees:view" },
  attendance: { title: "Attendance Report", permission: "attendance:view", hasDateFilter: true },
  payroll: { title: "Payroll Report", permission: "payroll:view" },
  "cash-advances": { title: "Cash Advances Report", permission: "cash-advances:view" },
  inventory: { title: "Inventory Report", permission: "inventory:view" },
  "low-stock": { title: "Low Stock Report", permission: "inventory:view" },
  sales: { title: "Sales Report", permission: "sales:view", hasDateFilter: true },
  kpi: { title: "KPI Report", permission: "kpi:view" },
  "expiring-documents": { title: "Expiring Documents", permission: "documents:view" },
}

export default function ReportViewerPage() {
  const { type } = useParams<{ type: string }>()
  const { can } = usePermissions()
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  const config = REPORT_CONFIG[type]

  const { data, isLoading } = useQuery({
    queryKey: ["report", type, dateFrom, dateTo],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (dateFrom) params.set("dateFrom", dateFrom)
      if (dateTo) params.set("dateTo", dateTo)
      const res = await fetch(`/api/reports/${type}?${params}`)
      if (!res.ok) throw new Error("Failed to fetch report")
      return res.json()
    },
    enabled: !!config,
  })

  if (!config) return <div className="p-6">Unknown report type</div>

  const handleExport = () => {
    const params = new URLSearchParams({ format: "csv" })
    if (dateFrom) params.set("dateFrom", dateFrom)
    if (dateTo) params.set("dateTo", dateTo)
    window.open(`/api/reports/${type}?${params}`, "_blank")
  }

  const rows = data?.data || []
  const columns = data?.columns || []

  if (isLoading) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <PageHeader title={config.title} description={`${rows.length} records`}>
        <div className="flex gap-2">
          <Button variant="outline" render={<Link href="/reports" />}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>
          {can("reports:export") && rows.length > 0 && (
            <Button onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
          )}
        </div>
      </PageHeader>

      {config.hasDateFilter && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label className="text-xs">From</Label>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-[160px]" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">To</Label>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-[160px]" />
          </div>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="flex min-h-[300px] items-center justify-center rounded-lg border border-dashed text-muted-foreground">
          No data available for this report
        </div>
      ) : (
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((col: any) => (
                  <TableHead key={col.key}>{col.label}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row: any, i: number) => (
                <TableRow key={i}>
                  {columns.map((col: any) => (
                    <TableCell key={col.key} className="text-sm">
                      {row[col.key] ?? "—"}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
