"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { format } from "date-fns"
import { ChevronLeft, ChevronRight, Settings2 } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { usePermissions } from "@/hooks/use-permissions"

export default function KpiPage() {
  const [page, setPage] = useState(1)
  const [definitionId, setDefinitionId] = useState("")
  const [periodType, setPeriodType] = useState("")
  const { can } = usePermissions()
  const pageSize = 20

  const { data: defsData } = useQuery({
    queryKey: ["kpi-definitions"],
    queryFn: async () => {
      const res = await fetch("/api/kpi/definitions")
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
  })

  const { data, isLoading } = useQuery({
    queryKey: ["kpi-records", page, definitionId, periodType],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), pageSize: pageSize.toString() })
      if (definitionId) params.set("definitionId", definitionId)
      if (periodType) params.set("periodType", periodType)
      const res = await fetch(`/api/kpi/records?${params}`)
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
  })

  const definitions = defsData?.data || []
  const records = data?.data || []
  const total = data?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  if (isLoading) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <PageHeader title="KPI Tracking" description="Monitor employee and team performance">
        {can("kpi:create") && (
          <Button variant="outline" render={<Link href="/kpi/definitions" />}>
            <Settings2 className="mr-2 h-4 w-4" /> Manage Definitions
          </Button>
        )}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={definitionId} onValueChange={(v) => { setDefinitionId(v === "all" || v === null ? "" : v); setPage(1) }}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All KPIs" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All KPIs</SelectItem>
            {definitions.map((d: any) => (
              <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={periodType} onValueChange={(v) => { setPeriodType(v === "all" || v === null ? "" : v); setPage(1) }}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="All Periods" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Periods</SelectItem>
            <SelectItem value="WEEKLY">Weekly</SelectItem>
            <SelectItem value="MONTHLY">Monthly</SelectItem>
            <SelectItem value="QUARTERLY">Quarterly</SelectItem>
            <SelectItem value="ANNUAL">Annual</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>KPI</TableHead>
              <TableHead>Employee</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Period</TableHead>
              <TableHead className="text-right">Target</TableHead>
              <TableHead className="text-right">Actual</TableHead>
              <TableHead className="text-right">Achievement</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No KPI records found
                </TableCell>
              </TableRow>
            ) : (
              records.map((r: any) => {
                const target = Number(r.targetValue)
                const actual = Number(r.actualValue)
                const achievement = target > 0 ? Math.round((actual / target) * 100) : 0
                const isGood = r.definition.targetType === "LOWER_IS_BETTER"
                  ? actual <= target
                  : actual >= target

                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div className="font-medium">{r.definition.name}</div>
                      <div className="text-xs text-muted-foreground">{r.definition.unit}</div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{r.employee.firstName} {r.employee.lastName}</div>
                      <div className="text-xs text-muted-foreground">{r.employee.employeeCode}</div>
                    </TableCell>
                    <TableCell className="text-sm">{r.employee.department}</TableCell>
                    <TableCell className="text-sm">
                      <Badge variant="outline" className="mr-1">{r.periodType}</Badge>
                      {format(new Date(r.periodStart), "MMM d")} – {format(new Date(r.periodEnd), "MMM d")}
                    </TableCell>
                    <TableCell className="text-right text-sm">{target}</TableCell>
                    <TableCell className="text-right text-sm">{actual}</TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={isGood ? "default" : "destructive"}
                        className={isGood ? "bg-emerald-600 text-white" : ""}
                      >
                        {achievement}%
                      </Badge>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage((p) => p - 1)} disabled={page <= 1}>
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages}>
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
