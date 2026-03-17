"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Loader2, Trash2, Save } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/shared/status-badge"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { toast } from "sonner"

export default function BranchDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()

  const [name, setName] = useState("")
  const [code, setCode] = useState("")
  const [address, setAddress] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [isMain, setIsMain] = useState(false)
  const [isActive, setIsActive] = useState(true)

  // Settings management
  const [settingKey, setSettingKey] = useState("")
  const [settingValue, setSettingValue] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["branch", id],
    queryFn: async () => {
      const res = await fetch(`/api/branches/${id}`)
      if (!res.ok) throw new Error("Failed to fetch branch")
      return res.json()
    },
  })

  const branch = data?.data

  useEffect(() => {
    if (branch) {
      setName(branch.name)
      setCode(branch.code)
      setAddress(branch.address || "")
      setPhone(branch.phone || "")
      setEmail(branch.email || "")
      setIsMain(branch.isMain)
      setIsActive(branch.isActive)
    }
  }, [branch])

  const updateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/branches/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          code,
          address: address || undefined,
          phone: phone || undefined,
          email: email || undefined,
          isMain,
          isActive,
        }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to update branch")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Branch updated")
      queryClient.invalidateQueries({ queryKey: ["branch", id] })
      queryClient.invalidateQueries({ queryKey: ["branches"] })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/branches/${id}`, { method: "DELETE" })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to delete branch")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Branch deleted")
      router.push("/branches")
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  if (isLoading) return <PageSkeleton />

  if (!branch) {
    return (
      <div className="space-y-6">
        <PageHeader title="Branch Not Found" />
        <p className="text-muted-foreground">The requested branch does not exist.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={branch.name}
        description={`Branch ${branch.code}`}
      >
        <div className="flex items-center gap-2">
          {branch.isMain && (
            <Badge variant="default" className="bg-blue-600 text-white">Main Branch</Badge>
          )}
          <StatusBadge status={branch.isActive ? "ACTIVE" : "INACTIVE"} />
        </div>
      </PageHeader>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{branch._count?.employees || 0}</div>
            <p className="text-xs text-muted-foreground">Employees</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{branch._count?.users || 0}</div>
            <p className="text-xs text-muted-foreground">Users</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{branch._count?.inventoryItems || 0}</div>
            <p className="text-xs text-muted-foreground">Inventory Items</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{branch._count?.saleRecords || 0}</div>
            <p className="text-xs text-muted-foreground">Sales Records</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{branch._count?.attendanceRecords || 0}</div>
            <p className="text-xs text-muted-foreground">Attendance</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{branch._count?.payrollPeriods || 0}</div>
            <p className="text-xs text-muted-foreground">Payroll Periods</p>
          </CardContent>
        </Card>
      </div>

      {/* Edit Form */}
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Branch Information</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              updateMutation.mutate()
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="name">Branch Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="code">Branch Code</Label>
              <Input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-4 pt-1">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="isMain"
                  checked={isMain}
                  onCheckedChange={(checked) => setIsMain(checked === true)}
                />
                <Label htmlFor="isMain" className="cursor-pointer text-sm font-normal">
                  Main branch
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="isActive"
                  checked={isActive}
                  onCheckedChange={(checked) => setIsActive(checked === true)}
                />
                <Label htmlFor="isActive" className="cursor-pointer text-sm font-normal">
                  Active
                </Label>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <Save className="mr-2 h-4 w-4" />
                Save Changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Settings */}
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Branch Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {branch.settings && branch.settings.length > 0 ? (
            <div className="rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-3 py-2 text-left font-medium">Key</th>
                    <th className="px-3 py-2 text-left font-medium">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {branch.settings.map((s: any) => (
                    <tr key={s.id} className="border-b last:border-0">
                      <td className="px-3 py-2 font-mono text-xs">{s.key}</td>
                      <td className="px-3 py-2">{s.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No custom settings configured for this branch.</p>
          )}
        </CardContent>
      </Card>

      {/* Delete */}
      <Separator />

      <Card className="max-w-2xl border-destructive/30">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">
            Deleting a branch is permanent and cannot be undone. All branch settings will be removed.
            The branch must have no associated employees, inventory, sales, attendance, or payroll records.
          </p>
          <Dialog>
            <DialogTrigger
              render={
                <Button variant="destructive" />
              }
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete Branch
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete Branch</DialogTitle>
                <DialogDescription>
                  Are you sure you want to delete &quot;{branch.name}&quot; ({branch.code})? This action cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>
                  Cancel
                </DialogClose>
                <Button
                  variant="destructive"
                  onClick={() => deleteMutation.mutate()}
                  disabled={deleteMutation.isPending}
                >
                  {deleteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Delete
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>
    </div>
  )
}
