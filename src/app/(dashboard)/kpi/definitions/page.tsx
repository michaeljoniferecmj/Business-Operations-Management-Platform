"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Plus, Loader2, Pencil, Trash2 } from "lucide-react"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { toast } from "sonner"

interface KpiForm {
  name: string
  description: string
  unit: string
  targetType: string
}

const emptyForm: KpiForm = { name: "", description: "", unit: "", targetType: "HIGHER_IS_BETTER" }

export default function KpiDefinitionsPage() {
  const queryClient = useQueryClient()
  const [dialog, setDialog] = useState<{ mode: "create" | "edit"; id?: string } | null>(null)
  const [form, setForm] = useState<KpiForm>(emptyForm)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ["kpi-definitions-all"],
    queryFn: async () => {
      const res = await fetch("/api/kpi/definitions?activeOnly=false")
      if (!res.ok) throw new Error("Failed to fetch")
      return res.json()
    },
  })

  const saveMutation = useMutation({
    mutationFn: async () => {
      const url = dialog?.mode === "edit"
        ? `/api/kpi/definitions/${dialog.id}`
        : "/api/kpi/definitions"
      const res = await fetch(url, {
        method: dialog?.mode === "edit" ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to save")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success(dialog?.mode === "edit" ? "Definition updated" : "Definition created")
      queryClient.invalidateQueries({ queryKey: ["kpi-definitions-all"] })
      setDialog(null)
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async (defId: string) => {
      const res = await fetch(`/api/kpi/definitions/${defId}`, { method: "DELETE" })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to delete")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Definition deactivated")
      queryClient.invalidateQueries({ queryKey: ["kpi-definitions-all"] })
      setDeleteId(null)
    },
    onError: (err: Error) => { toast.error(err.message); setDeleteId(null) },
  })

  const definitions = data?.data || []

  if (isLoading) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <PageHeader title="KPI Definitions" description="Define and manage KPI metrics">
        <Button onClick={() => { setForm(emptyForm); setDialog({ mode: "create" }) }}>
          <Plus className="mr-2 h-4 w-4" /> New Definition
        </Button>
      </PageHeader>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Target Type</TableHead>
              <TableHead>Records</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {definitions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No KPI definitions yet
                </TableCell>
              </TableRow>
            ) : (
              definitions.map((d: any) => (
                <TableRow key={d.id} className={!d.isActive ? "opacity-50" : ""}>
                  <TableCell className="font-medium">{d.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">
                    {d.description || "—"}
                  </TableCell>
                  <TableCell className="text-sm">{d.unit}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {d.targetType.replace(/_/g, " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{d._count?.records || 0}</TableCell>
                  <TableCell>
                    <Badge variant={d.isActive ? "default" : "secondary"}
                      className={d.isActive ? "bg-emerald-600 text-white" : ""}
                    >
                      {d.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setForm({
                            name: d.name,
                            description: d.description || "",
                            unit: d.unit,
                            targetType: d.targetType,
                          })
                          setDialog({ mode: "edit", id: d.id })
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {d.isActive && (
                        <Button variant="ghost" size="sm" onClick={() => setDeleteId(d.id)}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={!!dialog} onOpenChange={() => setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog?.mode === "edit" ? "Edit Definition" : "New KPI Definition"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Description (Optional)</Label>
              <Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={2} />
            </div>
            <div className="space-y-2">
              <Label>Unit</Label>
              <Input placeholder="e.g., units, $, %, hours" value={form.unit} onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Target Type</Label>
              <Select value={form.targetType} onValueChange={(v) => v && setForm((f) => ({ ...f, targetType: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HIGHER_IS_BETTER">Higher is Better</SelectItem>
                  <SelectItem value="LOWER_IS_BETTER">Lower is Better</SelectItem>
                  <SelectItem value="EXACT">Exact Match</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button disabled={saveMutation.isPending || !form.name || !form.unit} onClick={() => saveMutation.mutate()}>
              {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {dialog?.mode === "edit" ? "Save Changes" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={() => setDeleteId(null)}
        title="Deactivate KPI Definition"
        description="This will deactivate the KPI definition. Existing records will be preserved."
        confirmText="Deactivate"
        variant="destructive"
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        isLoading={deleteMutation.isPending}
      />
    </div>
  )
}
