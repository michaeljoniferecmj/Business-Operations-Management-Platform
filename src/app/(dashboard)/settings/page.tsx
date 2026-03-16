"use client"

import { useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { usePermissions } from "@/hooks/use-permissions"
import { PageHeader } from "@/components/layout/page-header"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { Loader2, Plus, Pencil, UserPlus } from "lucide-react"
import { getPermissions, type Permission } from "@/lib/permissions"
import { Role } from "@prisma/client"

const ROLES = ["OWNER", "ADMIN", "HR", "PAYROLL_STAFF", "INVENTORY_STAFF", "SALES_MANAGER", "TEAM_LEAD", "EMPLOYEE"] as const

const roleLabels: Record<string, string> = {
  OWNER: "Owner", ADMIN: "Admin", HR: "HR", PAYROLL_STAFF: "Payroll Staff",
  INVENTORY_STAFF: "Inventory Staff", SALES_MANAGER: "Sales Manager",
  TEAM_LEAD: "Team Lead", EMPLOYEE: "Employee",
}

// General Settings
function GeneralSettings() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await fetch("/api/settings")
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
  })

  const [companyName, setCompanyName] = useState("")
  const [shiftStart, setShiftStart] = useState("09:00")
  const [shiftEnd, setShiftEnd] = useState("18:00")

  useEffect(() => {
    if (data?.data) {
      setCompanyName(data.data.companyName || "")
      setShiftStart(data.data.shiftStartTime || "09:00")
      setShiftEnd(data.data.shiftEndTime || "18:00")
    }
  }, [data])

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName, shiftStartTime: shiftStart, shiftEndTime: shiftEnd }),
      })
      if (!res.ok) throw new Error("Failed to save")
      return res.json()
    },
    onSuccess: () => {
      toast.success("Settings saved")
      queryClient.invalidateQueries({ queryKey: ["settings"] })
    },
    onError: () => toast.error("Failed to save settings"),
  })

  return (
    <Card>
      <CardHeader><CardTitle>General Settings</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Company Name</Label>
          <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Your Company Name" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Shift Start Time</Label>
            <Input type="time" value={shiftStart} onChange={(e) => setShiftStart(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Shift End Time</Label>
            <Input type="time" value={shiftEnd} onChange={(e) => setShiftEnd(e.target.value)} />
          </div>
        </div>
        <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Save Settings
        </Button>
      </CardContent>
    </Card>
  )
}

// User Management
function UserManagement() {
  const queryClient = useQueryClient()
  const [showDialog, setShowDialog] = useState(false)
  const [editUser, setEditUser] = useState<any>(null)

  const { data } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await fetch("/api/users")
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
  })

  const users = data?.data || []

  // Add/Edit form
  const [formName, setFormName] = useState("")
  const [formEmail, setFormEmail] = useState("")
  const [formPassword, setFormPassword] = useState("")
  const [formRole, setFormRole] = useState<string>("EMPLOYEE")
  const [formActive, setFormActive] = useState(true)

  function openAdd() {
    setEditUser(null)
    setFormName(""); setFormEmail(""); setFormPassword(""); setFormRole("EMPLOYEE"); setFormActive(true)
    setShowDialog(true)
  }

  function openEdit(user: any) {
    setEditUser(user)
    setFormName(user.name); setFormEmail(user.email); setFormPassword(""); setFormRole(user.role); setFormActive(user.isActive)
    setShowDialog(true)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editUser) {
        const body: any = { name: formName, role: formRole, isActive: formActive }
        if (formPassword) body.password = formPassword
        const res = await fetch(`/api/users/${editUser.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
        if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error(b.error || "Failed") }
        return res.json()
      } else {
        const res = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: formName, email: formEmail, password: formPassword, role: formRole }),
        })
        if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error(b.error || "Failed") }
        return res.json()
      }
    },
    onSuccess: () => {
      toast.success(editUser ? "User updated" : "User created")
      queryClient.invalidateQueries({ queryKey: ["users"] })
      setShowDialog(false)
    },
    onError: (err: Error) => toast.error(err.message),
  })

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openAdd}>
          <UserPlus className="h-4 w-4" data-icon="inline-start" />
          Add User
        </Button>
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Linked Employee</TableHead>
              <TableHead className="w-[80px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user: any) => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell><Badge variant="secondary">{roleLabels[user.role] || user.role}</Badge></TableCell>
                <TableCell>
                  <Badge variant={user.isActive ? "default" : "outline"}>
                    {user.isActive ? "Active" : "Inactive"}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {user.employee ? `${user.employee.firstName} ${user.employee.lastName}` : "—"}
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon-sm" onClick={() => openEdit(user)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editUser ? "Edit User" : "Add User"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={formName} onChange={(e) => setFormName(e.target.value)} />
            </div>
            {!editUser && (
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} />
              </div>
            )}
            <div className="space-y-2">
              <Label>{editUser ? "New Password (leave blank to keep)" : "Password"}</Label>
              <Input type="password" value={formPassword} onChange={(e) => setFormPassword(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={formRole} onValueChange={(val) => { if (val !== null) setFormRole(val) }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map(r => <SelectItem key={r} value={r}>{roleLabels[r]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {editUser ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// Roles Overview
function RolesOverview() {
  return (
    <div className="space-y-4">
      {ROLES.map(role => (
        <Card key={role}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">{roleLabels[role]}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1">
              {getPermissions(role as Role).map(p => (
                <Badge key={p} variant="outline" className="text-xs">{p}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default function SettingsPage() {
  const { can } = usePermissions()

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Manage system settings and users" />
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          {can("users:view") && <TabsTrigger value="users">Users</TabsTrigger>}
          <TabsTrigger value="roles">Roles</TabsTrigger>
        </TabsList>
        <TabsContent value="general" className="mt-4">
          <GeneralSettings />
        </TabsContent>
        {can("users:view") && (
          <TabsContent value="users" className="mt-4">
            <UserManagement />
          </TabsContent>
        )}
        <TabsContent value="roles" className="mt-4">
          <RolesOverview />
        </TabsContent>
      </Tabs>
    </div>
  )
}
