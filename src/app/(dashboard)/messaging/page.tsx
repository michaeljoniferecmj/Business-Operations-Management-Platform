"use client"

import { useState, useMemo } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import {
  Send,
  Mail,
  Phone,
  History,
  FileText,
  Users,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Eye,
} from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { StatusBadge } from "@/components/shared/status-badge"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { Badge } from "@/components/ui/badge"
import { usePermissions } from "@/hooks/use-permissions"

// ─── Types ────────────────────────────────────────────────────────
interface Employee {
  id: string
  firstName: string
  lastName: string
  employeeCode: string
  email: string | null
  phone: string | null
}

interface MessageRecord {
  id: string
  channel: "EMAIL" | "SMS"
  status: string
  subject: string | null
  body: string
  recipientAddr: string
  sentAt: string | null
  createdAt: string
  errorMessage: string | null
  recipient: { firstName: string; lastName: string; employeeCode: string }
  sentBy: { name: string }
}

interface Template {
  id: string
  name: string
  channel: "EMAIL" | "SMS"
  subject: string | null
  body: string
  variables: string[]
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// ─── Data Hooks ───────────────────────────────────────────────────
function useEmployees() {
  return useQuery({
    queryKey: ["employees-for-messaging"],
    queryFn: async () => {
      const res = await fetch("/api/employees?pageSize=200&status=ACTIVE")
      if (!res.ok) throw new Error("Failed to fetch employees")
      return res.json()
    },
  })
}

function useMessages(page: number, channel: string, status: string) {
  return useQuery({
    queryKey: ["messages", page, channel, status],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), pageSize: "10" })
      if (channel) params.set("channel", channel)
      if (status) params.set("status", status)
      const res = await fetch(`/api/messaging?${params}`)
      if (!res.ok) throw new Error("Failed to fetch messages")
      return res.json()
    },
  })
}

function useTemplates(channel?: string) {
  return useQuery({
    queryKey: ["message-templates", channel],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (channel) params.set("channel", channel)
      const res = await fetch(`/api/messaging/templates?${params}`)
      if (!res.ok) throw new Error("Failed to fetch templates")
      return res.json()
    },
  })
}

// ─── Main Page ────────────────────────────────────────────────────
export default function MessagingPage() {
  const { can } = usePermissions()

  const { data: empData, isLoading: empLoading } = useEmployees()
  const employees: Employee[] = empData?.data || []

  if (empLoading) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messaging Center"
        description="Send email and SMS messages to employees"
      />

      <Tabs defaultValue="send">
        <TabsList>
          <TabsTrigger value="send">
            <Send className="mr-1.5 h-3.5 w-3.5" /> Send Message
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="mr-1.5 h-3.5 w-3.5" /> History
          </TabsTrigger>
          <TabsTrigger value="templates">
            <FileText className="mr-1.5 h-3.5 w-3.5" /> Templates
          </TabsTrigger>
          {can("messaging:bulk-send") && (
            <TabsTrigger value="bulk">
              <Users className="mr-1.5 h-3.5 w-3.5" /> Bulk Send
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="send">
          {can("messaging:send") ? (
            <SendMessageTab employees={employees} />
          ) : (
            <NoPermission action="send messages" />
          )}
        </TabsContent>
        <TabsContent value="history">
          <HistoryTab />
        </TabsContent>
        <TabsContent value="templates">
          <TemplatesTab />
        </TabsContent>
        {can("messaging:bulk-send") && (
          <TabsContent value="bulk">
            <BulkSendTab employees={employees} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}

function NoPermission({ action }: { action: string }) {
  return (
    <Card>
      <CardContent className="py-12 text-center text-muted-foreground">
        You do not have permission to {action}.
      </CardContent>
    </Card>
  )
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SEND MESSAGE TAB
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function SendMessageTab({ employees }: { employees: Employee[] }) {
  const queryClient = useQueryClient()
  const [channel, setChannel] = useState<"EMAIL" | "SMS">("EMAIL")
  const [recipientId, setRecipientId] = useState("")
  const [templateId, setTemplateId] = useState("")
  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")
  const [showConfirm, setShowConfirm] = useState(false)

  const { data: tplData } = useTemplates(channel)
  const templates: Template[] = (tplData?.data || []).filter((t: Template) => t.isActive)

  const selectedEmployee = employees.find((e) => e.id === recipientId)

  const contactWarning = useMemo(() => {
    if (!selectedEmployee) return null
    if (channel === "EMAIL" && !selectedEmployee.email) {
      return `${selectedEmployee.firstName} ${selectedEmployee.lastName} has no email address on file.`
    }
    if (channel === "SMS" && !selectedEmployee.phone) {
      return `${selectedEmployee.firstName} ${selectedEmployee.lastName} has no phone number on file.`
    }
    return null
  }, [selectedEmployee, channel])

  const sendMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/messaging", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          recipientId,
          subject: channel === "EMAIL" ? subject : undefined,
          body,
          templateId: templateId || undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Failed to send message")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Message sent successfully")
      setRecipientId("")
      setTemplateId("")
      setSubject("")
      setBody("")
      queryClient.invalidateQueries({ queryKey: ["messages"] })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  function handleTemplateSelect(tplId: string | null) {
    if (!tplId || tplId === "none") {
      setTemplateId("")
      return
    }
    setTemplateId(tplId)
    const tpl = templates.find((t) => t.id === tplId)
    if (tpl) {
      if (tpl.subject) setSubject(tpl.subject)
      setBody(tpl.body)
    }
  }

  const canSend = recipientId && body.trim() && (channel === "SMS" || subject.trim()) && !contactWarning

  return (
    <Card>
      <CardContent className="space-y-5 pt-6">
        {/* Channel */}
        <div className="space-y-2">
          <Label>Channel</Label>
          <Select
            value={channel}
            onValueChange={(v) => {
              if (v !== null) setChannel(v as "EMAIL" | "SMS")
            }}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="EMAIL">
                <Mail className="mr-1.5 inline h-3.5 w-3.5" /> Email
              </SelectItem>
              <SelectItem value="SMS">
                <Phone className="mr-1.5 inline h-3.5 w-3.5" /> SMS
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Recipient */}
        <div className="space-y-2">
          <Label>Recipient</Label>
          <Select
            value={recipientId}
            onValueChange={(v) => { if (v !== null) setRecipientId(v === "none" ? "" : v) }}
          >
            <SelectTrigger className="w-full max-w-md">
              <SelectValue placeholder="Select an employee" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Select an employee</SelectItem>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.firstName} {e.lastName} ({e.employeeCode})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {contactWarning && (
            <p className="text-sm text-destructive">{contactWarning}</p>
          )}
          {selectedEmployee && !contactWarning && (
            <p className="text-xs text-muted-foreground">
              {channel === "EMAIL"
                ? `Email: ${selectedEmployee.email}`
                : `Phone: ${selectedEmployee.phone}`}
            </p>
          )}
        </div>

        {/* Template (optional) */}
        <div className="space-y-2">
          <Label>Template (optional)</Label>
          <Select
            value={templateId || "none"}
            onValueChange={handleTemplateSelect}
          >
            <SelectTrigger className="w-full max-w-md">
              <SelectValue placeholder="No template" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No template</SelectItem>
              {templates.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {templateId && (() => {
            const tpl = templates.find((t) => t.id === templateId)
            return tpl && tpl.variables.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                Variables: {tpl.variables.map((v) => `{{${v}}}`).join(", ")}
              </p>
            ) : null
          })()}
        </div>

        {/* Subject (email only) */}
        {channel === "EMAIL" && (
          <div className="space-y-2">
            <Label>Subject</Label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Message subject"
              className="max-w-md"
            />
          </div>
        )}

        {/* Body */}
        <div className="space-y-2">
          <Label>Message Body</Label>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={channel === "EMAIL" ? "Write your email message..." : "Write your SMS message..."}
            className="min-h-[150px]"
          />
          <p className="text-xs text-muted-foreground">{body.length}/5000 characters</p>
        </div>

        {/* Send button */}
        <div className="flex gap-2 pt-2">
          <Button onClick={() => setShowConfirm(true)} disabled={!canSend}>
            <Send className="mr-1.5 h-4 w-4" /> Send Message
          </Button>
        </div>

        <ConfirmDialog
          open={showConfirm}
          onOpenChange={setShowConfirm}
          title="Confirm Send"
          description={
            selectedEmployee
              ? `Send this ${channel.toLowerCase()} message to ${selectedEmployee.firstName} ${selectedEmployee.lastName}?`
              : "Send this message?"
          }
          confirmText="Send"
          onConfirm={() => {
            setShowConfirm(false)
            sendMutation.mutate()
          }}
          isLoading={sendMutation.isPending}
        />
      </CardContent>
    </Card>
  )
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HISTORY TAB
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function HistoryTab() {
  const [page, setPage] = useState(1)
  const [channelFilter, setChannelFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [selectedMessage, setSelectedMessage] = useState<MessageRecord | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const pageSize = 10

  const { data, isLoading } = useMessages(page, channelFilter, statusFilter)
  const messages: MessageRecord[] = data?.data || []
  const total = data?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  function viewDetail(msg: MessageRecord) {
    setSelectedMessage(msg)
    setDetailOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Select
          value={channelFilter || "all"}
          onValueChange={(v) => {
            setChannelFilter(v === "all" || v === null ? "" : v)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="All Channels" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Channels</SelectItem>
            <SelectItem value="EMAIL">Email</SelectItem>
            <SelectItem value="SMS">SMS</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={statusFilter || "all"}
          onValueChange={(v) => {
            setStatusFilter(v === "all" || v === null ? "" : v)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="SENT">Sent</SelectItem>
            <SelectItem value="FAILED">Failed</SelectItem>
            <SelectItem value="QUEUED">Queued</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Recipient</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Subject / Preview</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sent At</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </TableCell>
              </TableRow>
            ) : messages.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  No messages found
                </TableCell>
              </TableRow>
            ) : (
              messages.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">
                    {m.recipient.firstName} {m.recipient.lastName}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {m.channel === "EMAIL" ? (
                        <><Mail className="mr-1 h-3 w-3" /> Email</>
                      ) : (
                        <><Phone className="mr-1 h-3 w-3" /> SMS</>
                      )}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-[250px] truncate text-sm">
                    {m.subject || m.body.substring(0, 60)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={m.status} />
                  </TableCell>
                  <TableCell className="text-sm">
                    {m.sentAt ? format(new Date(m.sentAt), "MMM d, yyyy h:mm a") : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => viewDetail(m)}>
                      <Eye className="mr-1 h-3.5 w-3.5" /> View
                    </Button>
                  </TableCell>
                </TableRow>
              ))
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

      {/* Message Detail Dialog */}
      <MessageDetailDialog
        message={selectedMessage}
        open={detailOpen}
        onOpenChange={setDetailOpen}
      />
    </div>
  )
}

function MessageDetailDialog({
  message,
  open,
  onOpenChange,
}: {
  message: MessageRecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  if (!message) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Message Details</DialogTitle>
          <DialogDescription>
            {message.channel === "EMAIL" ? "Email" : "SMS"} to {message.recipient.firstName} {message.recipient.lastName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="font-medium text-muted-foreground">Channel</p>
              <Badge variant="outline" className="mt-1">
                {message.channel === "EMAIL" ? "Email" : "SMS"}
              </Badge>
            </div>
            <div>
              <p className="font-medium text-muted-foreground">Status</p>
              <div className="mt-1">
                <StatusBadge status={message.status} />
              </div>
            </div>
            <div>
              <p className="font-medium text-muted-foreground">Recipient</p>
              <p>{message.recipient.firstName} {message.recipient.lastName}</p>
            </div>
            <div>
              <p className="font-medium text-muted-foreground">Address</p>
              <p>{message.recipientAddr}</p>
            </div>
            <div>
              <p className="font-medium text-muted-foreground">Sent By</p>
              <p>{message.sentBy.name}</p>
            </div>
            <div>
              <p className="font-medium text-muted-foreground">Sent At</p>
              <p>{message.sentAt ? format(new Date(message.sentAt), "MMM d, yyyy h:mm a") : "—"}</p>
            </div>
          </div>

          {message.subject && (
            <div className="text-sm">
              <p className="font-medium text-muted-foreground">Subject</p>
              <p className="mt-1">{message.subject}</p>
            </div>
          )}

          <div className="text-sm">
            <p className="font-medium text-muted-foreground">Body</p>
            <div className="mt-1 whitespace-pre-wrap rounded-md border bg-muted/30 p-3 text-sm">
              {message.body}
            </div>
          </div>

          {message.errorMessage && (
            <div className="text-sm">
              <p className="font-medium text-destructive">Error</p>
              <p className="mt-1 text-destructive">{message.errorMessage}</p>
            </div>
          )}
        </div>

        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  )
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TEMPLATES TAB
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function TemplatesTab() {
  const { can } = usePermissions()
  const queryClient = useQueryClient()
  const { data, isLoading } = useTemplates()
  const templates: Template[] = data?.data || []

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Template | null>(null)

  // Form state
  const [name, setName] = useState("")
  const [channel, setChannel] = useState<"EMAIL" | "SMS">("EMAIL")
  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")
  const [variables, setVariables] = useState("")

  function openCreate() {
    setEditingTemplate(null)
    setName("")
    setChannel("EMAIL")
    setSubject("")
    setBody("")
    setVariables("")
    setDialogOpen(true)
  }

  function openEdit(tpl: Template) {
    setEditingTemplate(tpl)
    setName(tpl.name)
    setChannel(tpl.channel)
    setSubject(tpl.subject || "")
    setBody(tpl.body)
    setVariables(tpl.variables.join(", "))
    setDialogOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: any = {
        name,
        channel,
        subject: subject || undefined,
        body,
        variables: variables
          ? variables.split(",").map((v) => v.trim()).filter(Boolean)
          : [],
      }

      const url = editingTemplate
        ? `/api/messaging/templates/${editingTemplate.id}`
        : "/api/messaging/templates"

      const res = await fetch(url, {
        method: editingTemplate ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Failed to save template")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success(editingTemplate ? "Template updated" : "Template created")
      setDialogOpen(false)
      queryClient.invalidateQueries({ queryKey: ["message-templates"] })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/messaging/templates/${id}`, { method: "DELETE" })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Failed to delete template")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Template deleted")
      setDeleteTarget(null)
      queryClient.invalidateQueries({ queryKey: ["message-templates"] })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const canManage = can("messaging:templates")

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus className="mr-1.5 h-4 w-4" /> New Template
          </Button>
        </div>
      )}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Variables</TableHead>
              <TableHead>Status</TableHead>
              {canManage && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={canManage ? 5 : 4} className="py-8 text-center text-muted-foreground">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </TableCell>
              </TableRow>
            ) : templates.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canManage ? 5 : 4} className="py-8 text-center text-muted-foreground">
                  No templates found
                </TableCell>
              </TableRow>
            ) : (
              templates.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {t.channel === "EMAIL" ? "Email" : "SMS"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">
                    {t.variables.length > 0
                      ? t.variables.map((v) => `{{${v}}}`).join(", ")
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={t.isActive ? "ACTIVE" : "INACTIVE"} />
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="outline" size="sm" onClick={() => openEdit(t)}>
                          <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => setDeleteTarget(t)}>
                          <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create / Edit Template Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? "Edit Template" : "New Template"}</DialogTitle>
            <DialogDescription>
              {editingTemplate
                ? "Update the message template details below."
                : "Create a new message template for quick reuse."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Welcome Email"
              />
            </div>

            <div className="space-y-2">
              <Label>Channel</Label>
              <Select
                value={channel}
                onValueChange={(v) => {
                  if (v !== null) setChannel(v as "EMAIL" | "SMS")
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EMAIL">Email</SelectItem>
                  <SelectItem value="SMS">SMS</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {channel === "EMAIL" && (
              <div className="space-y-2">
                <Label>Subject (optional)</Label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Email subject line"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Body</Label>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write the template body. Use {{variable}} for placeholders."
                className="min-h-[120px]"
              />
            </div>

            <div className="space-y-2">
              <Label>Variables (comma-separated, optional)</Label>
              <Input
                value={variables}
                onChange={(e) => setVariables(e.target.value)}
                placeholder="e.g. firstName, position, startDate"
              />
              <p className="text-xs text-muted-foreground">
                These will appear as hints when using this template.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!name.trim() || !body.trim() || saveMutation.isPending}
            >
              {saveMutation.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {editingTemplate ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title="Delete Template"
        description={
          deleteTarget
            ? `Are you sure you want to delete the "${deleteTarget.name}" template? If it has been used, it will be deactivated instead.`
            : ""
        }
        confirmText="Delete"
        variant="destructive"
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
        isLoading={deleteMutation.isPending}
      />
    </div>
  )
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BULK SEND TAB
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function BulkSendTab({ employees }: { employees: Employee[] }) {
  const queryClient = useQueryClient()
  const [channel, setChannel] = useState<"EMAIL" | "SMS">("EMAIL")
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [templateId, setTemplateId] = useState("")
  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")
  const [showConfirm, setShowConfirm] = useState(false)
  const [search, setSearch] = useState("")

  const { data: tplData } = useTemplates(channel)
  const templates: Template[] = (tplData?.data || []).filter((t: Template) => t.isActive)

  // Filter employees that have the correct contact info for the channel
  const filteredEmployees = useMemo(() => {
    let list = employees
    if (search) {
      const s = search.toLowerCase()
      list = list.filter(
        (e) =>
          e.firstName.toLowerCase().includes(s) ||
          e.lastName.toLowerCase().includes(s) ||
          e.employeeCode.toLowerCase().includes(s)
      )
    }
    return list
  }, [employees, search])

  const employeesWithContact = useMemo(() => {
    return filteredEmployees.filter((e) =>
      channel === "EMAIL" ? !!e.email : !!e.phone
    )
  }, [filteredEmployees, channel])

  const employeesWithoutContact = useMemo(() => {
    return filteredEmployees.filter((e) =>
      channel === "EMAIL" ? !e.email : !e.phone
    )
  }, [filteredEmployees, channel])

  function toggleId(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    if (selectedIds.size === employeesWithContact.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(employeesWithContact.map((e) => e.id)))
    }
  }

  function handleTemplateSelect(tplId: string | null) {
    if (!tplId || tplId === "none") {
      setTemplateId("")
      return
    }
    setTemplateId(tplId)
    const tpl = templates.find((t) => t.id === tplId)
    if (tpl) {
      if (tpl.subject) setSubject(tpl.subject)
      setBody(tpl.body)
    }
  }

  // Reset selections when channel changes
  function handleChannelChange(v: string | null) {
    if (v !== null) {
      setChannel(v as "EMAIL" | "SMS")
      setSelectedIds(new Set())
      setTemplateId("")
    }
  }

  const bulkMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/messaging/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          recipientIds: Array.from(selectedIds),
          subject: channel === "EMAIL" ? subject : undefined,
          body,
          templateId: templateId || undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Failed to send bulk messages")
      }
      return res.json()
    },
    onSuccess: (data) => {
      const skipped = data.skipped?.length || 0
      const sent = data.data?.sentCount || selectedIds.size
      toast.success(`${sent} message${sent !== 1 ? "s" : ""} sent successfully${skipped > 0 ? ` (${skipped} skipped)` : ""}`)
      setSelectedIds(new Set())
      setSubject("")
      setBody("")
      setTemplateId("")
      queryClient.invalidateQueries({ queryKey: ["messages"] })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  const canSend = selectedIds.size > 0 && body.trim() && (channel === "SMS" || subject.trim())

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="space-y-5 pt-6">
          {/* Channel */}
          <div className="space-y-2">
            <Label>Channel</Label>
            <Select value={channel} onValueChange={handleChannelChange}>
              <SelectTrigger className="w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="EMAIL">
                  <Mail className="mr-1.5 inline h-3.5 w-3.5" /> Email
                </SelectItem>
                <SelectItem value="SMS">
                  <Phone className="mr-1.5 inline h-3.5 w-3.5" /> SMS
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Employee Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Recipients ({selectedIds.size} selected)</Label>
              <Button variant="outline" size="sm" onClick={toggleAll}>
                {selectedIds.size === employeesWithContact.length ? "Deselect All" : "Select All"}
              </Button>
            </div>

            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employees..."
              className="max-w-sm"
            />

            <div className="max-h-[280px] overflow-y-auto rounded-md border">
              {employeesWithContact.length === 0 ? (
                <p className="p-4 text-center text-sm text-muted-foreground">
                  No employees found with a valid {channel === "EMAIL" ? "email address" : "phone number"}.
                </p>
              ) : (
                <div className="divide-y">
                  {employeesWithContact.map((e) => (
                    <label
                      key={e.id}
                      className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-muted/50"
                    >
                      <Checkbox
                        checked={selectedIds.has(e.id)}
                        onCheckedChange={() => toggleId(e.id)}
                      />
                      <div className="flex-1 text-sm">
                        <span className="font-medium">
                          {e.firstName} {e.lastName}
                        </span>
                        <span className="ml-2 text-muted-foreground">
                          ({e.employeeCode})
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {channel === "EMAIL" ? e.email : e.phone}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {employeesWithoutContact.length > 0 && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                {employeesWithoutContact.length} employee{employeesWithoutContact.length !== 1 ? "s" : ""} excluded
                — missing {channel === "EMAIL" ? "email address" : "phone number"}
              </p>
            )}
          </div>

          {/* Template (optional) */}
          <div className="space-y-2">
            <Label>Template (optional)</Label>
            <Select
              value={templateId || "none"}
              onValueChange={handleTemplateSelect}
            >
              <SelectTrigger className="w-full max-w-md">
                <SelectValue placeholder="No template" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No template</SelectItem>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Subject (email only) */}
          {channel === "EMAIL" && (
            <div className="space-y-2">
              <Label>Subject</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Message subject"
                className="max-w-md"
              />
            </div>
          )}

          {/* Body */}
          <div className="space-y-2">
            <Label>Message Body</Label>
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your message..."
              className="min-h-[150px]"
            />
            <p className="text-xs text-muted-foreground">{body.length}/5000 characters</p>
          </div>

          {/* Send */}
          <div className="flex items-center gap-3 pt-2">
            <Button onClick={() => setShowConfirm(true)} disabled={!canSend}>
              <Users className="mr-1.5 h-4 w-4" /> Send to {selectedIds.size} Recipient{selectedIds.size !== 1 ? "s" : ""}
            </Button>
          </div>

          <ConfirmDialog
            open={showConfirm}
            onOpenChange={setShowConfirm}
            title="Confirm Bulk Send"
            description={`You are about to send a ${channel.toLowerCase()} message to ${selectedIds.size} employee${selectedIds.size !== 1 ? "s" : ""}. This action cannot be undone.`}
            confirmText={`Send to ${selectedIds.size}`}
            onConfirm={() => {
              setShowConfirm(false)
              bulkMutation.mutate()
            }}
            isLoading={bulkMutation.isPending}
          />
        </CardContent>
      </Card>
    </div>
  )
}
