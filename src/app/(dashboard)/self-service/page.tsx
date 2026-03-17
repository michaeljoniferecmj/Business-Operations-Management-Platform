"use client"

import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { format } from "date-fns"
import {
  User,
  CalendarCheck,
  Receipt,
  FileText,
  Clock,
  Banknote,
  ArrowRight,
} from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { useCurrentUser } from "@/hooks/use-current-user"

export default function SelfServicePage() {
  const { user } = useCurrentUser()

  const { data: profileData, isLoading } = useQuery({
    queryKey: ["self-service-profile"],
    queryFn: async () => {
      const res = await fetch("/api/self-service/profile")
      if (!res.ok) throw new Error("Failed to fetch profile")
      return res.json()
    },
    enabled: !!user?.employeeId,
  })

  const { data: leaveData } = useQuery({
    queryKey: ["self-service-leave-summary"],
    queryFn: async () => {
      const res = await fetch("/api/leave-requests?status=PENDING&pageSize=100")
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
    enabled: !!user?.employeeId,
  })

  const { data: cashAdvanceData } = useQuery({
    queryKey: ["self-service-cash-advances"],
    queryFn: async () => {
      const res = await fetch("/api/cash-advances?pageSize=100")
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
    enabled: !!user?.employeeId,
  })

  const profile = profileData?.data
  const pendingLeaves = leaveData?.data?.filter(
    (l: any) => l.employeeId === user?.employeeId && l.status === "PENDING"
  ).length ?? 0
  const activeCashAdvances = cashAdvanceData?.data?.filter(
    (a: any) => ["APPROVED", "PARTIALLY_PAID"].includes(a.status)
  ).length ?? 0

  if (isLoading) return <PageSkeleton />

  if (!user?.employeeId || !profile) {
    return (
      <div className="space-y-6">
        <PageHeader title="Self-Service" description="View your employee information and records" />
        <Card>
          <CardContent className="py-12 text-center">
            <User className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="text-lg font-semibold">No Employee Record</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Your account is not linked to an employee record. Please contact your administrator.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${profile.firstName}!`}
        description="Your self-service portal for viewing personal records and submitting requests"
      />

      {/* Quick Info Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Position</p>
            <p className="text-lg font-semibold">{profile.position}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Department</p>
            <p className="text-lg font-semibold">{profile.department}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Hire Date</p>
            <p className="text-lg font-semibold">
              {format(new Date(profile.hireDate), "MMM d, yyyy")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Status</p>
            <Badge
              variant={profile.employmentStatus === "ACTIVE" ? "default" : "secondary"}
              className={profile.employmentStatus === "ACTIVE" ? "bg-emerald-600 text-white" : ""}
            >
              {profile.employmentStatus}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900">
                <CalendarCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Attendance This Month</p>
                <p className="text-2xl font-bold">{profile.attendanceThisMonth}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900">
                <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pending Leave Requests</p>
                <p className="text-2xl font-bold text-amber-600">{pendingLeaves}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-100 dark:bg-purple-900">
                <Banknote className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active Cash Advances</p>
                <p className="text-2xl font-bold">{activeCashAdvances}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Links */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Links</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Button
              variant="outline"
              className="h-auto justify-between px-4 py-3"
              render={<Link href="/self-service/profile" />}
            >
              <div className="flex items-center gap-3">
                <User className="h-5 w-5 text-muted-foreground" />
                <span>My Profile</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button
              variant="outline"
              className="h-auto justify-between px-4 py-3"
              render={<Link href="/self-service/attendance" />}
            >
              <div className="flex items-center gap-3">
                <CalendarCheck className="h-5 w-5 text-muted-foreground" />
                <span>My Attendance</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button
              variant="outline"
              className="h-auto justify-between px-4 py-3"
              render={<Link href="/self-service/payslips" />}
            >
              <div className="flex items-center gap-3">
                <Receipt className="h-5 w-5 text-muted-foreground" />
                <span>My Payslips</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button
              variant="outline"
              className="h-auto justify-between px-4 py-3"
              render={<Link href="/self-service/documents" />}
            >
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-muted-foreground" />
                <span>My Documents</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button
              variant="outline"
              className="h-auto justify-between px-4 py-3"
              render={<Link href="/self-service/cash-advances" />}
            >
              <div className="flex items-center gap-3">
                <Banknote className="h-5 w-5 text-muted-foreground" />
                <span>My Cash Advances</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button
              variant="outline"
              className="h-auto justify-between px-4 py-3"
              render={<Link href="/leave" />}
            >
              <div className="flex items-center gap-3">
                <Clock className="h-5 w-5 text-muted-foreground" />
                <span>Leave Requests</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
