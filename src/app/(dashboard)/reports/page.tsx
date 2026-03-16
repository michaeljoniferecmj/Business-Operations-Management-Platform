"use client"

import Link from "next/link"
import {
  Users, Clock, Banknote, Package, AlertTriangle,
  TrendingUp, Target, HandCoins, FileText,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { usePermissions } from "@/hooks/use-permissions"
import type { Permission } from "@/lib/permissions"

interface ReportCard {
  type: string
  title: string
  description: string
  icon: LucideIcon
  permission: Permission
}

const REPORTS: ReportCard[] = [
  { type: "employee-directory", title: "Employee Directory", description: "All active employees with details", icon: Users, permission: "employees:view" },
  { type: "attendance", title: "Attendance Report", description: "Attendance records with filters", icon: Clock, permission: "attendance:view" },
  { type: "payroll", title: "Payroll Report", description: "Payroll records by period", icon: Banknote, permission: "payroll:view" },
  { type: "cash-advances", title: "Cash Advances", description: "All cash advance requests and status", icon: HandCoins, permission: "cash-advances:view" },
  { type: "inventory", title: "Inventory Report", description: "Current inventory with pricing", icon: Package, permission: "inventory:view" },
  { type: "low-stock", title: "Low Stock Alert", description: "Items below reorder threshold", icon: AlertTriangle, permission: "inventory:view" },
  { type: "sales", title: "Sales Report", description: "Sales records with date filters", icon: TrendingUp, permission: "sales:view" },
  { type: "kpi", title: "KPI Report", description: "KPI records and achievement", icon: Target, permission: "kpi:view" },
  { type: "expiring-documents", title: "Expiring Documents", description: "Documents expiring within 30 days", icon: FileText, permission: "documents:view" },
]

export default function ReportsPage() {
  const { can } = usePermissions()

  const visibleReports = REPORTS.filter((r) => can(r.permission))

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Generate and export business reports" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleReports.map((report) => {
          const Icon = report.icon
          return (
            <Link key={report.type} href={`/reports/${report.type}`}>
              <Card className="cursor-pointer transition-colors hover:bg-muted/50">
                <CardContent className="flex items-start gap-4 pt-6">
                  <div className="rounded-lg bg-muted p-3">
                    <Icon className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <h3 className="font-medium">{report.title}</h3>
                    <p className="text-sm text-muted-foreground">{report.description}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
