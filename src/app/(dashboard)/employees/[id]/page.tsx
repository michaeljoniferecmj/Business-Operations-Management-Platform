"use client"

import { useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import {
  ArrowLeft,
  CalendarIcon,
  Loader2,
  FileText,
  Upload,
  Clock,
} from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/layout/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { TableSkeleton } from "@/components/shared/loading-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { usePermissions } from "@/hooks/use-permissions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

// -------------------------------------------------------------------
// Types
// -------------------------------------------------------------------

interface Employee {
  id: string
  employeeCode: string
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  position: string
  department: string
  employmentType: string
  employmentStatus: string
  hireDate: string
  terminationDate: string | null
  compensationRate: number | string
  photoUrl: string | null
  address: string | null
  emergencyContact: string | null
  notes: string | null
  documents: Document[]
  user: { id: string; email: string; role: string; isActive: boolean } | null
  createdAt: string
  updatedAt: string
}

interface Document {
  id: string
  title: string
  category: string
  fileName: string
  fileUrl: string
  fileSize: number | null
  issueDate: string | null
  expiryDate: string | null
  notes: string | null
  createdAt: string
}

interface AttendanceRecord {
  id: string
  date: string
  timeIn: string | null
  timeOut: string | null
  status: string
  lateMinutes: number
  undertimeMinutes: number
  isManualEntry: boolean
  reason: string | null
}

interface AttendanceResponse {
  data: AttendanceRecord[]
  total: number
  page: number
  pageSize: number
}

// -------------------------------------------------------------------
// Schema
// -------------------------------------------------------------------

const updateEmployeeSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address").or(z.literal("")),
  phone: z.string().optional(),
  position: z.string().min(1, "Position is required"),
  department: z.string().min(1, "Department is required"),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"]),
  employmentStatus: z.enum(["ACTIVE", "INACTIVE", "TERMINATED", "ON_LEAVE"]),
  hireDate: z.date({ error: "Hire date is required" }),
  compensationRate: z.coerce
    .number({ error: "Must be a number" })
    .positive("Compensation must be a positive number"),
  address: z.string().optional(),
  emergencyContact: z.string().optional(),
  notes: z.string().optional(),
})

type UpdateEmployeeFormValues = z.infer<typeof updateEmployeeSchema>

// -------------------------------------------------------------------
// Constants
// -------------------------------------------------------------------

const DEPARTMENTS = [
  "Administration",
  "Finance",
  "Human Resources",
  "IT",
  "Marketing",
  "Operations",
  "Production",
  "Sales",
  "Warehouse",
]

const EMPLOYMENT_TYPES = [
  { value: "FULL_TIME", label: "Full-time" },
  { value: "PART_TIME", label: "Part-time" },
  { value: "CONTRACT", label: "Contract" },
  { value: "INTERN", label: "Intern" },
]

const STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "TERMINATED", label: "Terminated" },
  { value: "ON_LEAVE", label: "On Leave" },
]

const DOCUMENT_CATEGORY_LABELS: Record<string, string> = {
  ID: "ID",
  CERTIFICATE: "Certificate",
  CONTRACT: "Contract",
  RESUME: "Resume",
  COMPLIANCE: "Compliance",
  SUPPORTING: "Supporting",
  CUSTOM: "Custom",
}

// -------------------------------------------------------------------
// API helpers
// -------------------------------------------------------------------

async function fetchEmployee(id: string): Promise<{ data: Employee }> {
  const res = await fetch(`/api/employees/${id}`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || "Failed to fetch employee")
  }
  return res.json()
}

async function updateEmployee(id: string, data: UpdateEmployeeFormValues) {
  const res = await fetch(`/api/employees/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...data,
      email: data.email || null,
      phone: data.phone || null,
      address: data.address || null,
      emergencyContact: data.emergencyContact || null,
      notes: data.notes || null,
      hireDate: data.hireDate.toISOString(),
    }),
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || "Failed to update employee")
  }

  return res.json()
}

async function fetchAttendance(
  employeeId: string,
  page: number
): Promise<AttendanceResponse> {
  const params = new URLSearchParams({
    employeeId,
    page: String(page),
    pageSize: "10",
  })
  const res = await fetch(`/api/attendance?${params.toString()}`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || "Failed to fetch attendance")
  }
  return res.json()
}

// -------------------------------------------------------------------
// Sub-components
// -------------------------------------------------------------------

function ProfileTab({
  employee,
  canEdit,
}: {
  employee: Employee
  canEdit: boolean
}) {
  const queryClient = useQueryClient()
  const [hireDateOpen, setHireDateOpen] = useState(false)

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isDirty },
  } = useForm<UpdateEmployeeFormValues>({
    resolver: zodResolver(updateEmployeeSchema) as any,
    defaultValues: {
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email ?? "",
      phone: employee.phone ?? "",
      position: employee.position,
      department: employee.department,
      employmentType: employee.employmentType as UpdateEmployeeFormValues["employmentType"],
      employmentStatus: employee.employmentStatus as UpdateEmployeeFormValues["employmentStatus"],
      hireDate: new Date(employee.hireDate),
      compensationRate: Number(employee.compensationRate),
      address: employee.address ?? "",
      emergencyContact: employee.emergencyContact ?? "",
      notes: employee.notes ?? "",
    },
  })

  const hireDate = watch("hireDate")
  const department = watch("department")
  const employmentType = watch("employmentType")
  const employmentStatus = watch("employmentStatus")

  const mutation = useMutation({
    mutationFn: (data: UpdateEmployeeFormValues) =>
      updateEmployee(employee.id, data),
    onSuccess: () => {
      toast.success("Employee updated successfully")
      queryClient.invalidateQueries({ queryKey: ["employee", employee.id] })
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  function onSubmit(data: UpdateEmployeeFormValues) {
    mutation.mutate(data)
  }

  const isReadOnly = !canEdit

  return (
    <Card className="p-6">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
        {/* Employee Code + Status Summary */}
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted/50 p-4">
          <div>
            <p className="text-xs text-muted-foreground">Employee Code</p>
            <p className="text-sm font-semibold">{employee.employeeCode}</p>
          </div>
          <div className="mx-2 h-8 w-px bg-border" />
          <div>
            <p className="text-xs text-muted-foreground">Status</p>
            <StatusBadge status={employee.employmentStatus} />
          </div>
          <div className="mx-2 h-8 w-px bg-border" />
          <div>
            <p className="text-xs text-muted-foreground">Joined</p>
            <p className="text-sm font-medium">
              {format(new Date(employee.hireDate), "PPP")}
            </p>
          </div>
        </div>

        {/* Personal Information */}
        <div>
          <h3 className="mb-4 text-base font-medium">Personal Information</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="firstName">
                First Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="firstName"
                {...register("firstName")}
                disabled={isReadOnly}
                aria-invalid={!!errors.firstName}
              />
              {errors.firstName && (
                <p className="text-xs text-destructive">{errors.firstName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="lastName">
                Last Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="lastName"
                {...register("lastName")}
                disabled={isReadOnly}
                aria-invalid={!!errors.lastName}
              />
              {errors.lastName && (
                <p className="text-xs text-destructive">{errors.lastName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                {...register("email")}
                disabled={isReadOnly}
                aria-invalid={!!errors.email}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                {...register("phone")}
                disabled={isReadOnly}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                rows={2}
                {...register("address")}
                disabled={isReadOnly}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="emergencyContact">Emergency Contact</Label>
              <Input
                id="emergencyContact"
                {...register("emergencyContact")}
                disabled={isReadOnly}
              />
            </div>
          </div>
        </div>

        {/* Employment Details */}
        <div>
          <h3 className="mb-4 text-base font-medium">Employment Details</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="position">
                Position <span className="text-destructive">*</span>
              </Label>
              <Input
                id="position"
                {...register("position")}
                disabled={isReadOnly}
                aria-invalid={!!errors.position}
              />
              {errors.position && (
                <p className="text-xs text-destructive">{errors.position.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>
                Department <span className="text-destructive">*</span>
              </Label>
              <Select
                value={department}
                onValueChange={(val) =>
                  setValue("department", val ?? "", { shouldValidate: true })
                }
                disabled={isReadOnly}
              >
                <SelectTrigger className="w-full" aria-invalid={!!errors.department}>
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  {DEPARTMENTS.map((dept) => (
                    <SelectItem key={dept} value={dept}>
                      {dept}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.department && (
                <p className="text-xs text-destructive">{errors.department.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>
                Employment Type <span className="text-destructive">*</span>
              </Label>
              <Select
                value={employmentType}
                onValueChange={(val) => {
                  if (val)
                    setValue(
                      "employmentType",
                      val as UpdateEmployeeFormValues["employmentType"],
                      { shouldValidate: true }
                    )
                }}
                disabled={isReadOnly}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {EMPLOYMENT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.employmentType && (
                <p className="text-xs text-destructive">
                  {errors.employmentType.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Employment Status</Label>
              <Select
                value={employmentStatus}
                onValueChange={(val) => {
                  if (val)
                    setValue(
                      "employmentStatus",
                      val as UpdateEmployeeFormValues["employmentStatus"],
                      { shouldValidate: true }
                    )
                }}
                disabled={isReadOnly}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>
                Hire Date <span className="text-destructive">*</span>
              </Label>
              <Popover open={hireDateOpen} onOpenChange={setHireDateOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      disabled={isReadOnly}
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !hireDate && "text-muted-foreground"
                      )}
                    />
                  }
                >
                  <CalendarIcon className="size-4" data-icon="inline-start" />
                  {hireDate ? format(hireDate, "PPP") : "Pick a date"}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={hireDate}
                    onSelect={(date) => {
                      if (date) {
                        setValue("hireDate", date, { shouldValidate: true })
                      }
                      setHireDateOpen(false)
                    }}
                  />
                </PopoverContent>
              </Popover>
              {errors.hireDate && (
                <p className="text-xs text-destructive">{errors.hireDate.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="compensationRate">
                Compensation Rate <span className="text-destructive">*</span>
              </Label>
              <Input
                id="compensationRate"
                type="number"
                step="0.01"
                min="0"
                {...register("compensationRate")}
                disabled={isReadOnly}
                aria-invalid={!!errors.compensationRate}
              />
              {errors.compensationRate && (
                <p className="text-xs text-destructive">
                  {errors.compensationRate.message}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Notes */}
        <div>
          <h3 className="mb-4 text-base font-medium">Additional Notes</h3>
          <Textarea
            id="notes"
            rows={3}
            {...register("notes")}
            disabled={isReadOnly}
          />
        </div>

        {/* Submit */}
        {canEdit && (
          <div className="flex items-center justify-end gap-3 border-t pt-6">
            <Button type="submit" disabled={mutation.isPending || !isDirty}>
              {mutation.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              {mutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        )}
      </form>
    </Card>
  )
}

function DocumentsTab({ documents }: { documents: Document[] }) {
  const { can } = usePermissions()

  if (documents.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No documents yet"
        description="Employee documents and certificates will appear here once uploaded."
        action={
          can("documents:upload")
            ? { label: "Upload Document", onClick: () => toast.info("Document upload is coming soon.") }
            : undefined
        }
      />
    )
  }

  return (
    <div className="space-y-4">
      {can("documents:upload") && (
        <div className="flex justify-end">
          <Button
            variant="outline"
            onClick={() => toast.info("Document upload is coming soon.")}
          >
            <Upload className="size-4" data-icon="inline-start" />
            Upload Document
          </Button>
        </div>
      )}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="hidden sm:table-cell">Issued</TableHead>
              <TableHead>Expiry</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((doc) => {
              const isExpired =
                doc.expiryDate && new Date(doc.expiryDate) < new Date()
              const expiresSoon =
                doc.expiryDate &&
                !isExpired &&
                new Date(doc.expiryDate).getTime() - Date.now() <
                  30 * 24 * 60 * 60 * 1000

              return (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">{doc.title}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {DOCUMENT_CATEGORY_LABELS[doc.category] ?? doc.category}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {doc.issueDate
                      ? format(new Date(doc.issueDate), "PP")
                      : "-"}
                  </TableCell>
                  <TableCell>
                    {doc.expiryDate ? (
                      <span
                        className={cn(
                          isExpired && "text-destructive font-medium",
                          expiresSoon && "text-amber-600 font-medium"
                        )}
                      >
                        {format(new Date(doc.expiryDate), "PP")}
                        {isExpired && " (Expired)"}
                        {expiresSoon && " (Soon)"}
                      </span>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => window.open(doc.fileUrl, "_blank")}
                    >
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function AttendanceTab({ employeeId }: { employeeId: string }) {
  const [page, setPage] = useState(1)

  const { data, isLoading, isError } = useQuery({
    queryKey: ["attendance", employeeId, page],
    queryFn: () => fetchAttendance(employeeId, page),
  })

  const records = data?.data ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / 10))

  if (isLoading) {
    return <TableSkeleton rows={5} columns={5} />
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        Failed to load attendance records.
      </div>
    )
  }

  if (records.length === 0) {
    return (
      <EmptyState
        icon={Clock}
        title="No attendance records"
        description="Attendance records for this employee will appear here."
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden sm:table-cell">Time In</TableHead>
              <TableHead className="hidden sm:table-cell">Time Out</TableHead>
              <TableHead className="hidden md:table-cell">Late (min)</TableHead>
              <TableHead className="hidden md:table-cell">Undertime (min)</TableHead>
              <TableHead className="hidden lg:table-cell">Reason</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.map((rec) => (
              <TableRow key={rec.id}>
                <TableCell className="font-medium">
                  {format(new Date(rec.date), "PP")}
                </TableCell>
                <TableCell>
                  <StatusBadge status={rec.status} />
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {rec.timeIn
                    ? format(new Date(rec.timeIn), "hh:mm a")
                    : "-"}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {rec.timeOut
                    ? format(new Date(rec.timeOut), "hh:mm a")
                    : "-"}
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {rec.lateMinutes > 0 ? (
                    <span className="text-amber-600">{rec.lateMinutes}</span>
                  ) : (
                    "0"
                  )}
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {rec.undertimeMinutes > 0 ? (
                    <span className="text-amber-600">{rec.undertimeMinutes}</span>
                  ) : (
                    "0"
                  )}
                </TableCell>
                <TableCell className="hidden lg:table-cell max-w-[200px] truncate">
                  {rec.reason || "-"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing{" "}
            <span className="font-medium">{(page - 1) * 10 + 1}</span> to{" "}
            <span className="font-medium">{Math.min(page * 10, total)}</span>{" "}
            of <span className="font-medium">{total}</span> records
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// -------------------------------------------------------------------
// Page component
// -------------------------------------------------------------------

export default function EmployeeDetailPage() {
  const params = useParams()
  const id = params.id as string
  const { can } = usePermissions()

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["employee", id],
    queryFn: () => fetchEmployee(id),
    enabled: !!id,
  })

  const employee = data?.data

  // -------------------------------------------------------------------
  // Loading state
  // -------------------------------------------------------------------

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-8 w-8" />
          <Skeleton className="h-7 w-[250px]" />
        </div>
        <Skeleton className="h-10 w-[300px]" />
        <TableSkeleton rows={5} columns={4} />
      </div>
    )
  }

  // -------------------------------------------------------------------
  // Error state
  // -------------------------------------------------------------------

  if (isError || !employee) {
    return (
      <div className="space-y-6">
        <PageHeader title="Employee Not Found">
          <Button variant="outline" render={<Link href="/employees" />}>
            <ArrowLeft className="size-4" data-icon="inline-start" />
            Back to Employees
          </Button>
        </PageHeader>
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {(error as Error)?.message || "The employee record could not be found."}
        </div>
      </div>
    )
  }

  // -------------------------------------------------------------------
  // Main render
  // -------------------------------------------------------------------

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${employee.firstName} ${employee.lastName}`}
        description={`${employee.position} - ${employee.department}`}
      >
        <Button variant="outline" render={<Link href="/employees" />}>
          <ArrowLeft className="size-4" data-icon="inline-start" />
          Back to Employees
        </Button>
      </PageHeader>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="documents">
            Documents
            {employee.documents.length > 0 && (
              <Badge variant="secondary" className="ml-1.5 h-4 px-1.5 text-[10px]">
                {employee.documents.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-4">
          <ProfileTab
            employee={employee}
            canEdit={can("employees:edit")}
          />
        </TabsContent>

        <TabsContent value="documents" className="mt-4">
          <DocumentsTab documents={employee.documents} />
        </TabsContent>

        <TabsContent value="attendance" className="mt-4">
          <AttendanceTab employeeId={employee.id} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
