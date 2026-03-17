"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { GitBranch } from "lucide-react"
import { toast } from "sonner"

import { useCurrentUser } from "@/hooks/use-current-user"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface Branch {
  id: string
  code: string
  name: string
  isMain: boolean
}

export function BranchSwitcher() {
  const { user, updateSession } = useCurrentUser()
  const queryClient = useQueryClient()

  const { data: branchesData } = useQuery({
    queryKey: ["branches-switcher"],
    queryFn: async () => {
      const res = await fetch("/api/branches")
      if (!res.ok) throw new Error("Failed to fetch branches")
      return res.json()
    },
  })

  const switchMutation = useMutation({
    mutationFn: async (branchId: string | null) => {
      const res = await fetch("/api/auth/switch-branch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to switch branch")
      }
      return res.json()
    },
    onSuccess: async (data) => {
      await updateSession({ activeBranchId: data.activeBranchId })
      queryClient.invalidateQueries()
      toast.success("Branch switched")
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const branches: Branch[] = branchesData?.data || []

  // Don't render if no branches exist
  if (branches.length === 0) {
    return null
  }

  const currentValue = user?.activeBranchId || "__all__"

  const handleChange = (value: string | null) => {
    if (value === null) return
    const branchId = value === "__all__" ? null : value
    switchMutation.mutate(branchId)
  }

  const selectedBranch = branches.find((b) => b.id === user?.activeBranchId)
  const displayName = selectedBranch
    ? selectedBranch.name
    : "All Branches"

  return (
    <Select value={currentValue} onValueChange={handleChange}>
      <SelectTrigger className="w-[180px] gap-1.5" size="sm">
        <GitBranch className="size-3.5 shrink-0 text-muted-foreground" />
        <SelectValue placeholder={displayName} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__all__">All Branches</SelectItem>
        <SelectSeparator />
        {branches.map((branch) => (
          <SelectItem key={branch.id} value={branch.id}>
            {branch.name}
            {branch.isMain ? " (Main)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
