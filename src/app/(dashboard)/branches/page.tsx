"use client"

import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { StatusBadge } from "@/components/shared/status-badge"
import { Badge } from "@/components/ui/badge"
import { PageSkeleton } from "@/components/shared/loading-skeleton"

export default function BranchesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["branches"],
    queryFn: async () => {
      const res = await fetch("/api/branches?includeInactive=true")
      if (!res.ok) throw new Error("Failed to fetch branches")
      return res.json()
    },
  })

  const branches = data?.data || []

  if (isLoading) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <PageHeader title="Branches" description="Manage branch locations and settings">
        <Button render={<Link href="/branches/new" />}>
          <Plus className="mr-2 h-4 w-4" /> New Branch
        </Button>
      </PageHeader>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Main</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Employees</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {branches.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No branches found. Create your first branch to get started.
                </TableCell>
              </TableRow>
            ) : (
              branches.map((branch: any) => (
                <TableRow key={branch.id}>
                  <TableCell className="font-mono text-sm">{branch.code}</TableCell>
                  <TableCell className="font-medium">{branch.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {branch.address || "-"}
                  </TableCell>
                  <TableCell>
                    {branch.isMain && (
                      <Badge variant="default" className="bg-blue-600 text-white">Main</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={branch.isActive ? "ACTIVE" : "INACTIVE"} />
                  </TableCell>
                  <TableCell>{branch._count?.employees || 0}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" render={<Link href={`/branches/${branch.id}`} />}>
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
