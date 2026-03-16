"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { format } from "date-fns"
import { ArrowLeft, CalendarIcon, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

// -------------------------------------------------------------------
// Schema
// -------------------------------------------------------------------

const employeeFormSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address").or(z.literal("")),
  phone: z.string().optional(),
  position: z.string().min(1, "Position is required"),
  department: z.string().min(1, "Department is required"),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"], {
    error: "Employment type is required",
  }),
  hireDate: z.date({ error: "Hire date is required" }),
  compensationRate: z.coerce
    .number({ error: "Must be a number" })
    .positive("Compensation must be a positive number"),
  address: z.string().optional(),
  emergencyContact: z.string().optional(),
  notes: z.string().optional(),
})

type EmployeeFormValues = z.infer<typeof employeeFormSchema>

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

// -------------------------------------------------------------------
// API
// -------------------------------------------------------------------

async function createEmployee(data: EmployeeFormValues) {
  const res = await fetch("/api/employees", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...data,
      hireDate: data.hireDate.toISOString(),
    }),
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || "Failed to create employee")
  }

  return res.json()
}

// -------------------------------------------------------------------
// Page component
// -------------------------------------------------------------------

export default function NewEmployeePage() {
  const router = useRouter()
  const [hireDateOpen, setHireDateOpen] = useState(false)

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeFormSchema) as any,
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      position: "",
      department: "",
      employmentType: "FULL_TIME",
      compensationRate: undefined as unknown as number,
      address: "",
      emergencyContact: "",
      notes: "",
    },
  })

  const hireDate = watch("hireDate")
  const department = watch("department")
  const employmentType = watch("employmentType")

  const mutation = useMutation({
    mutationFn: createEmployee,
    onSuccess: () => {
      toast.success("Employee created successfully")
      router.push("/employees")
    },
    onError: (err: Error) => {
      toast.error(err.message)
    },
  })

  function onSubmit(data: EmployeeFormValues) {
    mutation.mutate(data)
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Add New Employee" description="Create a new employee record">
        <Button variant="outline" render={<Link href="/employees" />}>
          <ArrowLeft className="size-4" data-icon="inline-start" />
          Back to Employees
        </Button>
      </PageHeader>

      <Card className="p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* Personal Information */}
          <div>
            <h3 className="mb-4 text-base font-medium">Personal Information</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {/* First Name */}
              <div className="space-y-2">
                <Label htmlFor="firstName">
                  First Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="firstName"
                  placeholder="e.g. Juan"
                  {...register("firstName")}
                  aria-invalid={!!errors.firstName}
                />
                {errors.firstName && (
                  <p className="text-xs text-destructive">{errors.firstName.message}</p>
                )}
              </div>

              {/* Last Name */}
              <div className="space-y-2">
                <Label htmlFor="lastName">
                  Last Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="lastName"
                  placeholder="e.g. Dela Cruz"
                  {...register("lastName")}
                  aria-invalid={!!errors.lastName}
                />
                {errors.lastName && (
                  <p className="text-xs text-destructive">{errors.lastName.message}</p>
                )}
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="e.g. juan@company.com"
                  {...register("email")}
                  aria-invalid={!!errors.email}
                />
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email.message}</p>
                )}
              </div>

              {/* Phone */}
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  placeholder="e.g. +63 917 123 4567"
                  {...register("phone")}
                />
              </div>

              {/* Address */}
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="address">Address</Label>
                <Textarea
                  id="address"
                  placeholder="Full address"
                  rows={2}
                  {...register("address")}
                />
              </div>

              {/* Emergency Contact */}
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="emergencyContact">Emergency Contact</Label>
                <Input
                  id="emergencyContact"
                  placeholder="Name and phone number"
                  {...register("emergencyContact")}
                />
              </div>
            </div>
          </div>

          {/* Employment Details */}
          <div>
            <h3 className="mb-4 text-base font-medium">Employment Details</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Position */}
              <div className="space-y-2">
                <Label htmlFor="position">
                  Position <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="position"
                  placeholder="e.g. Sales Associate"
                  {...register("position")}
                  aria-invalid={!!errors.position}
                />
                {errors.position && (
                  <p className="text-xs text-destructive">{errors.position.message}</p>
                )}
              </div>

              {/* Department */}
              <div className="space-y-2">
                <Label>
                  Department <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={department}
                  onValueChange={(val) => setValue("department", val ?? "", { shouldValidate: true })}
                >
                  <SelectTrigger
                    className="w-full"
                    aria-invalid={!!errors.department}
                  >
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

              {/* Employment Type */}
              <div className="space-y-2">
                <Label>
                  Employment Type <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={employmentType}
                  onValueChange={(val) => {
                    if (val) setValue("employmentType", val as EmployeeFormValues["employmentType"], { shouldValidate: true })
                  }}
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
                  <p className="text-xs text-destructive">{errors.employmentType.message}</p>
                )}
              </div>

              {/* Hire Date */}
              <div className="space-y-2">
                <Label>
                  Hire Date <span className="text-destructive">*</span>
                </Label>
                <Popover open={hireDateOpen} onOpenChange={setHireDateOpen}>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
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

              {/* Compensation Rate */}
              <div className="space-y-2">
                <Label htmlFor="compensationRate">
                  Compensation Rate <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="compensationRate"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="e.g. 25000"
                  {...register("compensationRate")}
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

          {/* Additional Notes */}
          <div>
            <h3 className="mb-4 text-base font-medium">Additional Notes</h3>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="Any additional information about this employee..."
                rows={3}
                {...register("notes")}
              />
            </div>
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 border-t pt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/employees")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              {mutation.isPending ? "Creating..." : "Create Employee"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
