import { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse, getBranchFilter } from "@/lib/api-utils"
import { z } from "zod"

const createEmployeeSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  position: z.string().min(1, "Position is required"),
  department: z.string().min(1, "Department is required"),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"]),
  hireDate: z.coerce.date(),
  compensationRate: z.coerce.number().positive("Compensation must be positive"),
  address: z.string().optional().or(z.literal("")),
  emergencyContact: z.string().optional().or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("employees:view")
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10")
    const search = searchParams.get("search") || ""
    const department = searchParams.get("department") || ""
    const status = searchParams.get("status") || ""

    const where: any = { ...getBranchFilter(session) }

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { employeeCode: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ]
    }

    if (department) {
      where.department = department
    }

    if (status) {
      where.employmentStatus = status
    }

    const [data, total] = await Promise.all([
      prisma.employee.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.employee.count({ where }),
    ])

    return jsonResponse({ data, total, page, pageSize })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("employees:create")
    const body = await req.json()
    const validated = createEmployeeSchema.parse(body)

    // Generate next employee code
    const lastEmployee = await prisma.employee.findFirst({
      orderBy: { employeeCode: "desc" },
    })

    let nextCode = "EMP-0001"
    if (lastEmployee) {
      const num = parseInt(lastEmployee.employeeCode.split("-")[1]) + 1
      nextCode = `EMP-${num.toString().padStart(4, "0")}`
    }

    const employee = await prisma.employee.create({
      data: {
        employeeCode: nextCode,
        firstName: validated.firstName,
        lastName: validated.lastName,
        email: validated.email || null,
        phone: validated.phone || null,
        position: validated.position,
        department: validated.department,
        employmentType: validated.employmentType as any,
        hireDate: validated.hireDate,
        compensationRate: validated.compensationRate,
        address: validated.address || null,
        emergencyContact: validated.emergencyContact || null,
        notes: validated.notes || null,
        branchId: session.user.activeBranchId || undefined,
      },
    })

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "CREATE",
        module: "employees",
        targetId: employee.id,
        details: { employeeCode: nextCode, name: `${validated.firstName} ${validated.lastName}` },
      },
    })

    return jsonResponse({ data: employee }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0].message, 422)
    }
    return handleApiError(error)
  }
}
