import { PrismaClient, Role, EmploymentType, EmploymentStatus, DocumentCategory, AttendanceStatus, StockMovementType, PayrollPeriodStatus, PayrollRecordStatus, CashAdvanceStatus, KpiPeriodType } from "@prisma/client"
import { hashSync } from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  console.log("Seeding database...")

  // ─── Settings ───────────────────────────────────────
  await prisma.setting.upsert({
    where: { key: "companyName" },
    update: {},
    create: { key: "companyName", value: "My Business" },
  })
  await prisma.setting.upsert({
    where: { key: "shiftStartTime" },
    update: {},
    create: { key: "shiftStartTime", value: "09:00" },
  })
  await prisma.setting.upsert({
    where: { key: "shiftEndTime" },
    update: {},
    create: { key: "shiftEndTime", value: "18:00" },
  })

  // ─── Employees ──────────────────────────────────────
  const employees = await Promise.all([
    prisma.employee.upsert({
      where: { employeeCode: "EMP-0001" },
      update: {},
      create: {
        employeeCode: "EMP-0001",
        firstName: "Michael",
        lastName: "Owner",
        email: "owner@business.com",
        phone: "+1234567890",
        position: "CEO",
        department: "Management",
        employmentType: EmploymentType.FULL_TIME,
        employmentStatus: EmploymentStatus.ACTIVE,
        hireDate: new Date("2020-01-15"),
        compensationRate: 10000,
      },
    }),
    prisma.employee.upsert({
      where: { employeeCode: "EMP-0002" },
      update: {},
      create: {
        employeeCode: "EMP-0002",
        firstName: "Sarah",
        lastName: "Admin",
        email: "sarah@business.com",
        phone: "+1234567891",
        position: "Office Manager",
        department: "Administration",
        employmentType: EmploymentType.FULL_TIME,
        employmentStatus: EmploymentStatus.ACTIVE,
        hireDate: new Date("2021-03-10"),
        compensationRate: 5000,
      },
    }),
    prisma.employee.upsert({
      where: { employeeCode: "EMP-0003" },
      update: {},
      create: {
        employeeCode: "EMP-0003",
        firstName: "James",
        lastName: "Rivera",
        email: "james@business.com",
        phone: "+1234567892",
        position: "HR Specialist",
        department: "Human Resources",
        employmentType: EmploymentType.FULL_TIME,
        employmentStatus: EmploymentStatus.ACTIVE,
        hireDate: new Date("2021-06-01"),
        compensationRate: 4500,
      },
    }),
    prisma.employee.upsert({
      where: { employeeCode: "EMP-0004" },
      update: {},
      create: {
        employeeCode: "EMP-0004",
        firstName: "Emily",
        lastName: "Chen",
        email: "emily@business.com",
        phone: "+1234567893",
        position: "Sales Lead",
        department: "Sales",
        employmentType: EmploymentType.FULL_TIME,
        employmentStatus: EmploymentStatus.ACTIVE,
        hireDate: new Date("2022-01-15"),
        compensationRate: 4000,
      },
    }),
    prisma.employee.upsert({
      where: { employeeCode: "EMP-0005" },
      update: {},
      create: {
        employeeCode: "EMP-0005",
        firstName: "David",
        lastName: "Kim",
        email: "david@business.com",
        phone: "+1234567894",
        position: "Warehouse Manager",
        department: "Inventory",
        employmentType: EmploymentType.FULL_TIME,
        employmentStatus: EmploymentStatus.ACTIVE,
        hireDate: new Date("2022-04-01"),
        compensationRate: 3800,
      },
    }),
    prisma.employee.upsert({
      where: { employeeCode: "EMP-0006" },
      update: {},
      create: {
        employeeCode: "EMP-0006",
        firstName: "Maria",
        lastName: "Santos",
        email: "maria@business.com",
        phone: "+1234567895",
        position: "Sales Associate",
        department: "Sales",
        employmentType: EmploymentType.PART_TIME,
        employmentStatus: EmploymentStatus.ACTIVE,
        hireDate: new Date("2023-02-14"),
        compensationRate: 2500,
      },
    }),
    prisma.employee.upsert({
      where: { employeeCode: "EMP-0007" },
      update: {},
      create: {
        employeeCode: "EMP-0007",
        firstName: "Alex",
        lastName: "Thompson",
        email: "alex@business.com",
        phone: "+1234567896",
        position: "Intern",
        department: "Administration",
        employmentType: EmploymentType.INTERN,
        employmentStatus: EmploymentStatus.ACTIVE,
        hireDate: new Date("2024-06-01"),
        compensationRate: 1500,
      },
    }),
  ])

  // ─── Users (linked to employees) ───────────────────
  const passwordHash = hashSync("password123", 10)

  await Promise.all([
    prisma.user.upsert({
      where: { email: "owner@business.com" },
      update: {},
      create: {
        email: "owner@business.com",
        name: "Michael Owner",
        hashedPassword: passwordHash,
        role: Role.OWNER,
        employeeId: employees[0].id,
      },
    }),
    prisma.user.upsert({
      where: { email: "sarah@business.com" },
      update: {},
      create: {
        email: "sarah@business.com",
        name: "Sarah Admin",
        hashedPassword: passwordHash,
        role: Role.ADMIN,
        employeeId: employees[1].id,
      },
    }),
    prisma.user.upsert({
      where: { email: "james@business.com" },
      update: {},
      create: {
        email: "james@business.com",
        name: "James Rivera",
        hashedPassword: passwordHash,
        role: Role.HR,
        employeeId: employees[2].id,
      },
    }),
    prisma.user.upsert({
      where: { email: "emily@business.com" },
      update: {},
      create: {
        email: "emily@business.com",
        name: "Emily Chen",
        hashedPassword: passwordHash,
        role: Role.SALES_MANAGER,
        employeeId: employees[3].id,
      },
    }),
    prisma.user.upsert({
      where: { email: "david@business.com" },
      update: {},
      create: {
        email: "david@business.com",
        name: "David Kim",
        hashedPassword: passwordHash,
        role: Role.INVENTORY_STAFF,
        employeeId: employees[4].id,
      },
    }),
    prisma.user.upsert({
      where: { email: "maria@business.com" },
      update: {},
      create: {
        email: "maria@business.com",
        name: "Maria Santos",
        hashedPassword: passwordHash,
        role: Role.EMPLOYEE,
        employeeId: employees[5].id,
      },
    }),
  ])

  // ─── Inventory Items ────────────────────────────────
  const items = await Promise.all([
    prisma.inventoryItem.upsert({
      where: { itemCode: "INV-0001" },
      update: {},
      create: {
        itemCode: "INV-0001",
        name: "Office Paper (Ream)",
        category: "Office Supplies",
        unit: "ream",
        currentStock: 45,
        reorderThreshold: 20,
        costPrice: 5.50,
        sellingPrice: 8.00,
      },
    }),
    prisma.inventoryItem.upsert({
      where: { itemCode: "INV-0002" },
      update: {},
      create: {
        itemCode: "INV-0002",
        name: "Printer Ink Cartridge",
        category: "Office Supplies",
        unit: "piece",
        currentStock: 8,
        reorderThreshold: 10,
        costPrice: 25.00,
        sellingPrice: 35.00,
      },
    }),
    prisma.inventoryItem.upsert({
      where: { itemCode: "INV-0003" },
      update: {},
      create: {
        itemCode: "INV-0003",
        name: "Widget Type A",
        category: "Products",
        unit: "piece",
        currentStock: 150,
        reorderThreshold: 50,
        costPrice: 12.00,
        sellingPrice: 24.99,
      },
    }),
    prisma.inventoryItem.upsert({
      where: { itemCode: "INV-0004" },
      update: {},
      create: {
        itemCode: "INV-0004",
        name: "Widget Type B",
        category: "Products",
        unit: "piece",
        currentStock: 5,
        reorderThreshold: 30,
        costPrice: 18.00,
        sellingPrice: 39.99,
      },
    }),
    prisma.inventoryItem.upsert({
      where: { itemCode: "INV-0005" },
      update: {},
      create: {
        itemCode: "INV-0005",
        name: "Packaging Boxes (Large)",
        category: "Packaging",
        unit: "piece",
        currentStock: 200,
        reorderThreshold: 50,
        costPrice: 2.00,
        sellingPrice: 3.50,
      },
    }),
  ])

  // ─── Attendance Records (last 7 days) ──────────────
  const today = new Date()
  for (let d = 6; d >= 0; d--) {
    const date = new Date(today)
    date.setDate(date.getDate() - d)
    date.setHours(0, 0, 0, 0)

    // Skip weekends
    if (date.getDay() === 0 || date.getDay() === 6) continue

    for (const emp of employees.slice(0, 5)) {
      const isLate = Math.random() < 0.2
      const isAbsent = Math.random() < 0.1

      const timeIn = new Date(date)
      timeIn.setHours(isLate ? 9 + Math.floor(Math.random() * 2) : 9, isLate ? Math.floor(Math.random() * 30) : 0)

      const timeOut = new Date(date)
      timeOut.setHours(18, 0)

      await prisma.attendanceRecord.upsert({
        where: {
          employeeId_date: { employeeId: emp.id, date },
        },
        update: {},
        create: {
          employeeId: emp.id,
          date,
          timeIn: isAbsent ? null : timeIn,
          timeOut: isAbsent ? null : timeOut,
          status: isAbsent ? AttendanceStatus.ABSENT : isLate ? AttendanceStatus.LATE : AttendanceStatus.PRESENT,
          lateMinutes: isLate ? Math.floor(Math.random() * 60) + 1 : 0,
          undertimeMinutes: 0,
        },
      })
    }
  }

  // ─── Sale Records (last 14 days) ───────────────────
  const salesEmployees = [employees[3], employees[5]] // Emily & Maria
  const products = [
    { name: "Widget Type A", price: 24.99 },
    { name: "Widget Type B", price: 39.99 },
    { name: "Service Package Basic", price: 99.00 },
    { name: "Service Package Pro", price: 199.00 },
  ]

  for (let d = 13; d >= 0; d--) {
    const date = new Date(today)
    date.setDate(date.getDate() - d)
    date.setHours(0, 0, 0, 0)

    if (date.getDay() === 0 || date.getDay() === 6) continue

    for (const emp of salesEmployees) {
      const numSales = Math.floor(Math.random() * 3) + 1
      for (let s = 0; s < numSales; s++) {
        const product = products[Math.floor(Math.random() * products.length)]
        const quantity = Math.floor(Math.random() * 5) + 1

        await prisma.saleRecord.create({
          data: {
            date,
            employeeId: emp.id,
            productName: product.name,
            quantity,
            unitPrice: product.price,
            totalAmount: product.price * quantity,
          },
        })
      }
    }
  }

  // ─── Stock Movements ────────────────────────────────
  for (const item of items) {
    await prisma.stockMovement.create({
      data: {
        itemId: item.id,
        type: StockMovementType.STOCK_IN,
        quantity: item.currentStock,
        balanceAfter: item.currentStock,
        reason: "Initial stock",
        performedById: employees[4].id, // David - warehouse manager
      },
    })
  }

  // ─── Phase 2: KPI Definitions ──────────────────────
  const kpiDefs = await Promise.all([
    prisma.kpiDefinition.upsert({
      where: { id: "kpi-sales-revenue" },
      update: {},
      create: {
        id: "kpi-sales-revenue",
        name: "Monthly Sales Revenue",
        description: "Total sales revenue generated per month",
        unit: "$",
        targetType: "HIGHER_IS_BETTER",
      },
    }),
    prisma.kpiDefinition.upsert({
      where: { id: "kpi-customer-calls" },
      update: {},
      create: {
        id: "kpi-customer-calls",
        name: "Customer Calls",
        description: "Number of customer calls handled per month",
        unit: "calls",
        targetType: "HIGHER_IS_BETTER",
      },
    }),
    prisma.kpiDefinition.upsert({
      where: { id: "kpi-error-rate" },
      update: {},
      create: {
        id: "kpi-error-rate",
        name: "Error Rate",
        description: "Percentage of errors in order fulfillment",
        unit: "%",
        targetType: "LOWER_IS_BETTER",
      },
    }),
  ])

  // ─── Phase 2: KPI Records ────────────────────────
  const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1)
  const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0)

  for (const emp of [employees[3], employees[5]]) {
    await prisma.kpiRecord.upsert({
      where: {
        definitionId_employeeId_periodStart_periodEnd: {
          definitionId: kpiDefs[0].id,
          employeeId: emp.id,
          periodStart: lastMonthStart,
          periodEnd: lastMonthEnd,
        },
      },
      update: {},
      create: {
        definitionId: kpiDefs[0].id,
        employeeId: emp.id,
        periodType: KpiPeriodType.MONTHLY,
        periodStart: lastMonthStart,
        periodEnd: lastMonthEnd,
        targetValue: 5000,
        actualValue: 3000 + Math.floor(Math.random() * 4000),
      },
    })
  }

  // ─── Phase 2: Cash Advances ──────────────────────
  // Pending
  await prisma.cashAdvance.upsert({
    where: { id: "ca-pending-1" },
    update: {},
    create: {
      id: "ca-pending-1",
      employeeId: employees[5].id,
      requestedAmount: 500,
      remainingBalance: 0,
      status: CashAdvanceStatus.PENDING,
      reason: "Emergency medical expense",
    },
  })

  // Get owner user for approvals
  const ownerUser = await prisma.user.findUnique({ where: { email: "owner@business.com" } })

  // Partially Paid
  const caPartial = await prisma.cashAdvance.upsert({
    where: { id: "ca-partial-1" },
    update: {},
    create: {
      id: "ca-partial-1",
      employeeId: employees[3].id,
      requestedAmount: 1000,
      approvedAmount: 1000,
      releasedAmount: 1000,
      remainingBalance: 600,
      status: CashAdvanceStatus.PARTIALLY_PAID,
      reason: "Housing deposit",
      approvedById: ownerUser?.id || employees[0].id,
      approvedAt: new Date(today.getFullYear(), today.getMonth() - 1, 5),
      disbursedAt: new Date(today.getFullYear(), today.getMonth() - 1, 6),
    },
  })

  // Payment for partial CA
  await prisma.cashAdvancePayment.upsert({
    where: { id: "cap-1" },
    update: {},
    create: {
      id: "cap-1",
      cashAdvanceId: caPartial.id,
      amount: 400,
      notes: "First installment payment",
    },
  })

  // Fully Paid
  const caFull = await prisma.cashAdvance.upsert({
    where: { id: "ca-full-1" },
    update: {},
    create: {
      id: "ca-full-1",
      employeeId: employees[2].id,
      requestedAmount: 300,
      approvedAmount: 300,
      releasedAmount: 300,
      remainingBalance: 0,
      status: CashAdvanceStatus.FULLY_PAID,
      reason: "School tuition advance",
      approvedById: ownerUser?.id || employees[0].id,
      approvedAt: new Date(today.getFullYear(), today.getMonth() - 2, 10),
      disbursedAt: new Date(today.getFullYear(), today.getMonth() - 2, 11),
    },
  })

  await prisma.cashAdvancePayment.upsert({
    where: { id: "cap-2" },
    update: {},
    create: {
      id: "cap-2",
      cashAdvanceId: caFull.id,
      amount: 300,
      notes: "Full repayment via payroll",
    },
  })

  // ─── Phase 2: Payroll Period (PAID) ──────────────
  const prevMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1)
  const prevMonthEnd = new Date(today.getFullYear(), today.getMonth() - 1, 15)

  const payrollPeriod = await prisma.payrollPeriod.upsert({
    where: {
      startDate_endDate: {
        startDate: prevMonthStart,
        endDate: prevMonthEnd,
      },
    },
    update: {},
    create: {
      name: `${prevMonthStart.toLocaleDateString("en-US", { month: "long", year: "numeric" })} — 1st Half`,
      startDate: prevMonthStart,
      endDate: prevMonthEnd,
      status: PayrollPeriodStatus.PAID,
      createdById: ownerUser?.id || employees[0].id,
      approvedById: ownerUser?.id || employees[0].id,
      approvedAt: new Date(today.getFullYear(), today.getMonth() - 1, 18),
    },
  })

  // Create payroll records for first 5 employees
  for (const emp of employees.slice(0, 5)) {
    const basePay = Number(emp.compensationRate)
    const lateDeductions = Math.round(Math.random() * 50 * 100) / 100
    const grossPay = basePay
    const netPay = Math.round((grossPay - lateDeductions) * 100) / 100

    await prisma.payrollRecord.upsert({
      where: {
        periodId_employeeId: {
          periodId: payrollPeriod.id,
          employeeId: emp.id,
        },
      },
      update: {},
      create: {
        periodId: payrollPeriod.id,
        employeeId: emp.id,
        status: PayrollRecordStatus.FINALIZED,
        basePay,
        overtimePay: 0,
        allowances: 0,
        lateDeductions,
        undertimeDeductions: 0,
        cashAdvanceDeductions: 0,
        otherDeductions: 0,
        grossPay,
        netPay,
        daysWorked: 11,
        daysAbsent: 0,
        totalLateMinutes: Math.floor(lateDeductions * 10),
        totalUndertimeMinutes: 0,
        overtimeHours: 0,
      },
    })
  }

  console.log("Seed completed successfully!")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
