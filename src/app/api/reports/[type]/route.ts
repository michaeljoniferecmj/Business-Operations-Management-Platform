import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requirePermission, jsonResponse, handleApiError, errorResponse, getBranchFilter } from "@/lib/api-utils"
import { toCsv, CsvColumn } from "@/lib/csv-utils"
import { Permission } from "@/lib/permissions"

interface ReportConfig {
  permission: Permission
  fetch: (params: URLSearchParams, session: any) => Promise<{ rows: Record<string, any>[]; columns: CsvColumn[] }>
}

const reportConfigs: Record<string, ReportConfig> = {
  "employee-directory": {
    permission: "employees:view",
    fetch: async (_params, session) => {
      const employees = await prisma.employee.findMany({
        where: { employmentStatus: "ACTIVE", ...getBranchFilter(session) },
        orderBy: { lastName: "asc" },
      })
      return {
        rows: employees.map((e) => ({
          code: e.employeeCode,
          name: `${e.firstName} ${e.lastName}`,
          email: e.email || "",
          phone: e.phone || "",
          department: e.department,
          position: e.position,
          type: e.employmentType,
          hireDate: e.hireDate.toISOString().split("T")[0],
        })),
        columns: [
          { key: "code", label: "Employee Code" },
          { key: "name", label: "Name" },
          { key: "email", label: "Email" },
          { key: "phone", label: "Phone" },
          { key: "department", label: "Department" },
          { key: "position", label: "Position" },
          { key: "type", label: "Employment Type" },
          { key: "hireDate", label: "Hire Date" },
        ],
      }
    },
  },

  attendance: {
    permission: "attendance:view",
    fetch: async (params, session) => {
      const dateFrom = params.get("dateFrom")
      const dateTo = params.get("dateTo")
      const where: any = { ...getBranchFilter(session) }
      if (dateFrom) where.date = { ...where.date, gte: new Date(dateFrom) }
      if (dateTo) where.date = { ...where.date, lte: new Date(dateTo) }

      const records = await prisma.attendanceRecord.findMany({
        where,
        include: { employee: { select: { firstName: true, lastName: true, employeeCode: true } } },
        orderBy: [{ date: "desc" }, { employee: { lastName: "asc" } }],
        take: 1000,
      })

      return {
        rows: records.map((r) => ({
          date: r.date.toISOString().split("T")[0],
          code: r.employee.employeeCode,
          name: `${r.employee.firstName} ${r.employee.lastName}`,
          status: r.status,
          timeIn: r.timeIn ? new Date(r.timeIn).toLocaleTimeString() : "",
          timeOut: r.timeOut ? new Date(r.timeOut).toLocaleTimeString() : "",
          lateMinutes: r.lateMinutes,
          undertimeMinutes: r.undertimeMinutes,
        })),
        columns: [
          { key: "date", label: "Date" },
          { key: "code", label: "Employee Code" },
          { key: "name", label: "Name" },
          { key: "status", label: "Status" },
          { key: "timeIn", label: "Time In" },
          { key: "timeOut", label: "Time Out" },
          { key: "lateMinutes", label: "Late (min)" },
          { key: "undertimeMinutes", label: "Undertime (min)" },
        ],
      }
    },
  },

  payroll: {
    permission: "payroll:view",
    fetch: async (params, session) => {
      const periodId = params.get("periodId")
      const branchFilter = getBranchFilter(session)
      const where: any = branchFilter.branchId ? { employee: { branchId: branchFilter.branchId } } : {}
      if (periodId) where.periodId = periodId

      const records = await prisma.payrollRecord.findMany({
        where,
        include: {
          employee: { select: { firstName: true, lastName: true, employeeCode: true, department: true } },
          period: { select: { name: true } },
        },
        orderBy: { employee: { lastName: "asc" } },
        take: 1000,
      })

      return {
        rows: records.map((r) => ({
          period: r.period.name,
          code: r.employee.employeeCode,
          name: `${r.employee.firstName} ${r.employee.lastName}`,
          department: r.employee.department,
          basePay: Number(r.basePay).toFixed(2),
          overtimePay: Number(r.overtimePay).toFixed(2),
          allowances: Number(r.allowances).toFixed(2),
          grossPay: Number(r.grossPay).toFixed(2),
          lateDeductions: Number(r.lateDeductions).toFixed(2),
          undertimeDeductions: Number(r.undertimeDeductions).toFixed(2),
          cashAdvanceDeductions: Number(r.cashAdvanceDeductions).toFixed(2),
          otherDeductions: Number(r.otherDeductions).toFixed(2),
          netPay: Number(r.netPay).toFixed(2),
          status: r.status,
        })),
        columns: [
          { key: "period", label: "Period" },
          { key: "code", label: "Employee Code" },
          { key: "name", label: "Name" },
          { key: "department", label: "Department" },
          { key: "basePay", label: "Base Pay" },
          { key: "overtimePay", label: "Overtime Pay" },
          { key: "allowances", label: "Allowances" },
          { key: "grossPay", label: "Gross Pay" },
          { key: "lateDeductions", label: "Late Deductions" },
          { key: "undertimeDeductions", label: "Undertime Deductions" },
          { key: "cashAdvanceDeductions", label: "CA Deductions" },
          { key: "otherDeductions", label: "Other Deductions" },
          { key: "netPay", label: "Net Pay" },
          { key: "status", label: "Status" },
        ],
      }
    },
  },

  inventory: {
    permission: "inventory:view",
    fetch: async (_params, session) => {
      const items = await prisma.inventoryItem.findMany({
        where: { isActive: true, ...getBranchFilter(session) },
        orderBy: { name: "asc" },
      })

      return {
        rows: items.map((i) => ({
          code: i.itemCode,
          name: i.name,
          category: i.category,
          unit: i.unit,
          stock: i.currentStock,
          reorder: i.reorderThreshold,
          cost: Number(i.costPrice).toFixed(2),
          selling: Number(i.sellingPrice).toFixed(2),
        })),
        columns: [
          { key: "code", label: "Item Code" },
          { key: "name", label: "Name" },
          { key: "category", label: "Category" },
          { key: "unit", label: "Unit" },
          { key: "stock", label: "Current Stock" },
          { key: "reorder", label: "Reorder Threshold" },
          { key: "cost", label: "Cost Price" },
          { key: "selling", label: "Selling Price" },
        ],
      }
    },
  },

  "low-stock": {
    permission: "inventory:view",
    fetch: async (_params, session) => {
      const items = await prisma.inventoryItem.findMany({
        where: { isActive: true, ...getBranchFilter(session) },
        orderBy: { name: "asc" },
      })

      const lowStock = items.filter((i) => i.currentStock <= i.reorderThreshold)

      return {
        rows: lowStock.map((i) => ({
          code: i.itemCode,
          name: i.name,
          category: i.category,
          stock: i.currentStock,
          reorder: i.reorderThreshold,
          deficit: i.reorderThreshold - i.currentStock,
        })),
        columns: [
          { key: "code", label: "Item Code" },
          { key: "name", label: "Name" },
          { key: "category", label: "Category" },
          { key: "stock", label: "Current Stock" },
          { key: "reorder", label: "Reorder Threshold" },
          { key: "deficit", label: "Deficit" },
        ],
      }
    },
  },

  sales: {
    permission: "sales:view",
    fetch: async (params, session) => {
      const dateFrom = params.get("dateFrom")
      const dateTo = params.get("dateTo")
      const where: any = { ...getBranchFilter(session) }
      if (dateFrom) where.date = { ...where.date, gte: new Date(dateFrom) }
      if (dateTo) where.date = { ...where.date, lte: new Date(dateTo) }

      const records = await prisma.saleRecord.findMany({
        where,
        include: { employee: { select: { firstName: true, lastName: true, employeeCode: true } } },
        orderBy: { date: "desc" },
        take: 1000,
      })

      return {
        rows: records.map((r) => ({
          date: r.date.toISOString().split("T")[0],
          code: r.employee.employeeCode,
          employee: `${r.employee.firstName} ${r.employee.lastName}`,
          product: r.productName,
          qty: r.quantity,
          unitPrice: Number(r.unitPrice).toFixed(2),
          total: Number(r.totalAmount).toFixed(2),
        })),
        columns: [
          { key: "date", label: "Date" },
          { key: "code", label: "Employee Code" },
          { key: "employee", label: "Employee" },
          { key: "product", label: "Product" },
          { key: "qty", label: "Quantity" },
          { key: "unitPrice", label: "Unit Price" },
          { key: "total", label: "Total" },
        ],
      }
    },
  },

  kpi: {
    permission: "kpi:view",
    fetch: async (params, session) => {
      const definitionId = params.get("definitionId")
      const branchFilter = getBranchFilter(session)
      const where: any = branchFilter.branchId ? { employee: { branchId: branchFilter.branchId } } : {}
      if (definitionId) where.definitionId = definitionId

      const records = await prisma.kpiRecord.findMany({
        where,
        include: {
          definition: { select: { name: true, unit: true, targetType: true } },
          employee: { select: { firstName: true, lastName: true, employeeCode: true, department: true } },
        },
        orderBy: { periodStart: "desc" },
        take: 1000,
      })

      return {
        rows: records.map((r) => {
          const target = Number(r.targetValue)
          const actual = Number(r.actualValue)
          const achievement = target > 0 ? Math.round((actual / target) * 100) : 0
          return {
            kpi: r.definition.name,
            code: r.employee.employeeCode,
            employee: `${r.employee.firstName} ${r.employee.lastName}`,
            department: r.employee.department,
            periodType: r.periodType,
            periodStart: r.periodStart.toISOString().split("T")[0],
            periodEnd: r.periodEnd.toISOString().split("T")[0],
            target,
            actual,
            unit: r.definition.unit,
            achievement: `${achievement}%`,
          }
        }),
        columns: [
          { key: "kpi", label: "KPI" },
          { key: "code", label: "Employee Code" },
          { key: "employee", label: "Employee" },
          { key: "department", label: "Department" },
          { key: "periodType", label: "Period Type" },
          { key: "periodStart", label: "Period Start" },
          { key: "periodEnd", label: "Period End" },
          { key: "target", label: "Target" },
          { key: "actual", label: "Actual" },
          { key: "unit", label: "Unit" },
          { key: "achievement", label: "Achievement" },
        ],
      }
    },
  },

  "cash-advances": {
    permission: "cash-advances:view",
    fetch: async (_params, session) => {
      const branchFilter = getBranchFilter(session)
      const where: any = branchFilter.branchId ? { employee: { branchId: branchFilter.branchId } } : {}
      const advances = await prisma.cashAdvance.findMany({
        where,
        include: {
          employee: { select: { firstName: true, lastName: true, employeeCode: true, department: true } },
          approvedBy: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 1000,
      })

      return {
        rows: advances.map((a) => ({
          code: a.employee.employeeCode,
          employee: `${a.employee.firstName} ${a.employee.lastName}`,
          department: a.employee.department,
          requested: Number(a.requestedAmount).toFixed(2),
          approved: a.approvedAmount ? Number(a.approvedAmount).toFixed(2) : "",
          released: a.releasedAmount ? Number(a.releasedAmount).toFixed(2) : "",
          remaining: Number(a.remainingBalance).toFixed(2),
          status: a.status,
          approvedBy: a.approvedBy?.name || "",
          date: a.createdAt.toISOString().split("T")[0],
        })),
        columns: [
          { key: "code", label: "Employee Code" },
          { key: "employee", label: "Employee" },
          { key: "department", label: "Department" },
          { key: "requested", label: "Requested" },
          { key: "approved", label: "Approved" },
          { key: "released", label: "Released" },
          { key: "remaining", label: "Remaining" },
          { key: "status", label: "Status" },
          { key: "approvedBy", label: "Approved By" },
          { key: "date", label: "Date" },
        ],
      }
    },
  },

  "expiring-documents": {
    permission: "documents:view",
    fetch: async (_params, session) => {
      const thirtyDays = new Date()
      thirtyDays.setDate(thirtyDays.getDate() + 30)
      const branchFilter = getBranchFilter(session)
      const employeeBranchFilter = branchFilter.branchId ? { employee: { branchId: branchFilter.branchId } } : {}

      const docs = await prisma.document.findMany({
        where: {
          expiryDate: { gte: new Date(), lte: thirtyDays },
          ...employeeBranchFilter,
        },
        include: {
          employee: { select: { firstName: true, lastName: true, employeeCode: true } },
        },
        orderBy: { expiryDate: "asc" },
      })

      return {
        rows: docs.map((d) => ({
          code: d.employee.employeeCode,
          employee: `${d.employee.firstName} ${d.employee.lastName}`,
          title: d.title,
          category: d.category,
          expiryDate: d.expiryDate?.toISOString().split("T")[0] || "",
        })),
        columns: [
          { key: "code", label: "Employee Code" },
          { key: "employee", label: "Employee" },
          { key: "title", label: "Document" },
          { key: "category", label: "Category" },
          { key: "expiryDate", label: "Expiry Date" },
        ],
      }
    },
  },
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ type: string }> }
) {
  try {
    const { type } = await params
    const config = reportConfigs[type]

    if (!config) {
      return errorResponse(`Unknown report type: ${type}`, 404)
    }

    const session = await requirePermission(config.permission)
    const { searchParams } = new URL(req.url)
    const format = searchParams.get("format")

    const { rows, columns } = await config.fetch(searchParams, session)

    if (format === "csv") {
      const csv = toCsv(rows, columns)
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="${type}-report.csv"`,
        },
      })
    }

    return jsonResponse({ data: rows, columns, total: rows.length })
  } catch (error) {
    return handleApiError(error)
  }
}
