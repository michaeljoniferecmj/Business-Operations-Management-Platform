# Business Operations Platform — Progress Tracker

## Phase 1 Implementation Checklist

Last Updated: 2026-03-16

### Step 1: Project Scaffolding
- [x] Next.js 16 with App Router, TypeScript, Tailwind v4
- [x] Install all dependencies (Prisma v6, NextAuth v5 beta, shadcn/ui v4, TanStack Table/Query, Recharts, Zod v4, React Hook Form, date-fns, lucide-react, bcryptjs)
- [x] Initialize shadcn/ui with 23 core components (base-ui/react primitives)
- [x] Set up Prisma schema with all Phase 1 models (8 models, 6 enums)
- [x] Create seed script (7 employees, 6 users, 5 inventory items, attendance + sales data)
- [x] Create `lib/db.ts` Prisma singleton
- [x] Create project directory structure
- [x] Create docs folder with progress tracking

### Step 2: Auth & RBAC
- [x] NextAuth v5 config with Credentials provider (JWT sessions)
- [x] Permission map in `lib/permissions.ts` — 8 roles, 26 permissions
- [x] `middleware.ts` — protect all routes, redirect to /login
- [x] Login page with email/password form (Suspense boundary for SSR)
- [x] `useCurrentUser` and `usePermissions` hooks
- [x] Session provider + QueryClient provider in `providers.tsx`
- [x] NextAuth type declarations (next-auth.d.ts)

### Step 3: Layout Shell
- [x] `app/(dashboard)/layout.tsx` — sidebar + topbar
- [x] Collapsible sidebar (64px collapsed / 256px expanded) with nav groups
- [x] Permission-based sidebar items (Overview, HR, Operations, System)
- [x] Topbar with user avatar, name, role badge, logout
- [x] `PageHeader` component (title, description, action buttons)
- [x] Responsive mobile sidebar (Sheet on < lg breakpoint)

### Step 4: Reusable Component Kit
- [x] DataTable — TanStack Table v8 wrapper with pagination, sorting, search, faceted filters, column visibility, row selection
- [x] DataTableColumnHeader — sortable column header with icons
- [x] DataTablePagination — rows per page, page navigation
- [x] MetricCard — icon, label, value, trend indicator
- [x] StatusBadge — maps enum status to colored badge with comprehensive defaults
- [x] ConfirmDialog — reusable destructive action modal
- [x] EmptyState — friendly message with CTA
- [x] LoadingSkeleton — TableSkeleton, CardSkeleton, PageSkeleton

### Step 5: Audit Log Utility
- [x] `lib/audit.ts` — `createAuditLog()` helper (non-throwing, logs failures to console)
- [x] `lib/upload.ts` — local filesystem upload (10MB max, unique filenames, path traversal protection)
- [x] `lib/api-utils.ts` — auth helpers (requirePermission, handleApiError, jsonResponse, errorResponse)
- [x] Zod validators for all modules (8 files in lib/validators/)

### Step 6: Employee Records
- [x] Employee list page (data table with search, department/status filters, pagination)
- [x] Employee create page (React Hook Form + Zod, date picker, department dropdown)
- [x] Employee detail/edit page (tabbed: Profile, Documents, Attendance)
- [x] API routes: GET list, POST create, GET/PUT/DELETE by ID
- [x] Auto-generate employee codes (EMP-0001)
- [x] Zod validation on all endpoints
- [x] Audit logging on create/update/delete

### Step 7: Employee Documents
- [x] Documents tab on employee detail page
- [x] Global documents overview page with category/expiry filters
- [x] File upload API (`/api/upload` — multipart form, local filesystem)
- [x] Document categories (7 types) & expiry tracking (30-day warnings, expired badges)
- [x] Audit logging on upload/delete
- [x] Employee-specific document API (`/api/employees/[id]/documents`)

### Step 8: Attendance
- [x] Attendance log page (date range + employee + status filters)
- [x] Manual entry form (standalone page at /attendance/record)
- [x] Auto-calculate late/undertime minutes (vs 09:00/18:00 shift times)
- [x] Unique constraint per employee per date (409 on duplicate)
- [x] Summary cards (present/absent/late counts)
- [x] Audit logging on create/adjust

### Step 9: Inventory
- [x] Item list page with search, category filter, low-stock-only toggle
- [x] Add item page with form validation
- [x] Item detail page with stock level cards, prices, movement history
- [x] Stock movement API with Prisma transactions (atomic STOCK_IN/STOCK_OUT/ADJUSTMENT)
- [x] Low stock highlighting (red when currentStock <= reorderThreshold)
- [x] Audit logging on adjustments

### Step 10: Sales
- [x] Sales overview page (summary cards + line chart + sales table)
- [x] Sales entry form (auto-calculate total = qty * price)
- [x] Summary endpoint: today/week/month totals
- [x] Line chart: 14-day daily sales trend (Recharts AreaChart)
- [x] Top performers table (top 5 by monthly sales)
- [x] Filters: date range, employee, product search

### Step 11: Dashboard
- [x] Metric cards: Sales Today, Active Employees, Attendance Today, Low Stock
- [x] Alerts: absent employees, low stock items, expiring documents
- [x] Charts: sales trend (AreaChart), attendance breakdown (BarChart)
- [x] Quick actions: Add Employee, Record Attendance, New Sale, Add Stock Item
- [x] Recent activity: last 10 audit log entries with time-ago formatting
- [x] Single aggregation API endpoint (`/api/dashboard`)

### Step 12: Settings & User Management
- [x] User management table (create, edit, assign roles, activate/deactivate)
- [x] General settings (company name, shift start/end times)
- [x] Role overview page (read-only permission display per role)
- [x] Tabbed layout (General / Users / Roles)

### Step 13: Audit Log Viewer
- [x] Data table with filters (module, action, date range)
- [x] Pagination, timestamp formatting, JSON detail preview
- [x] Read-only, Owner/Admin access only

## Phase 2 Implementation Checklist

Last Updated: 2026-03-16

### Step 1: Prisma Schema — New Models & Enums
- [x] 4 new enums: PayrollPeriodStatus, PayrollRecordStatus, CashAdvanceStatus, KpiPeriodType
- [x] 6 new models: PayrollPeriod, PayrollRecord, CashAdvance, CashAdvancePayment, KpiDefinition, KpiRecord
- [x] New relations on User (createdPayrollPeriods, approvedPayrollPeriods, approvedCashAdvances)
- [x] New relations on Employee (payrollRecords, cashAdvances, kpiRecords)
- [x] Unique constraints: PayrollPeriod(startDate, endDate), PayrollRecord(periodId, employeeId), KpiRecord(definitionId, employeeId, periodStart, periodEnd)

### Step 2: Permissions & Audit Constants
- [x] 12 new permissions: payroll (4), cash-advances (3), kpi (3), reports (2)
- [x] Role updates: OWNER/ADMIN (all 12), PAYROLL_STAFF (payroll+ca+reports), HR (kpi:view, reports:view), SALES_MANAGER (kpi all, reports:view), TEAM_LEAD (kpi:view, reports:view), EMPLOYEE (cash-advances:view own only)
- [x] 4 new AuditAction constants: COMPUTE, FINALIZE, DISBURSE, PROCESS
- [x] 2 new AuditModule constants: KPI, REPORT

### Step 3: Zod Validators
- [x] `validators/payroll.ts` — createPayrollPeriod, updatePayrollPeriod, adjustPayrollRecord
- [x] `validators/cash-advance.ts` — createCashAdvance, approveCashAdvance, disburseCashAdvance, addCashAdvancePayment
- [x] `validators/kpi.ts` — createKpiDefinition, updateKpiDefinition, createKpiRecord, bulkCreateKpiRecord
- [x] Barrel exports updated in `validators/index.ts`

### Step 4: Payroll Computation Logic
- [x] `lib/payroll-compute.ts` — pure functions (no Prisma imports)
- [x] `computePayrollForEmployee()` — full breakdown from compensation rate + attendance + cash advances
- [x] `calculateBasePay()` — full-time gets full rate; others prorated by daysWorked/totalWorkingDays
- [x] `calculateLateDeduction()` / `calculateUndertimeDeduction()` — minute rate from compensation
- [x] `calculateOvertimePay()` — 1.25x hourly rate multiplier
- [x] `getWorkingDaysInPeriod()` — weekday counter between dates
- [x] `aggregateAttendanceForPeriod()` — summarize attendance records

### Step 5: Payroll API Routes
- [x] `api/payroll/route.ts` — GET list (paginated, status filter), POST create period
- [x] `api/payroll/[id]/route.ts` — GET detail with records + summary totals, PUT status transitions (DRAFT→PROCESSING→APPROVED→PAID), DELETE (DRAFT only)
- [x] `api/payroll/[id]/compute/route.ts` — POST: fetch active employees, attendance, cash advances → compute → upsert PayrollRecord → set PROCESSING
- [x] `api/payroll/[id]/records/route.ts` — GET employee records for period
- [x] `api/payroll/[id]/records/[recordId]/route.ts` — PUT adjust individual record (allowances, overtime, deductions) with recalculation

### Step 6: Cash Advances API Routes
- [x] `api/cash-advances/route.ts` — GET list (EMPLOYEE sees own only), POST create
- [x] `api/cash-advances/[id]/route.ts` — GET detail, PUT actions (approve/reject/disburse/cancel) with status transition enforcement
- [x] `api/cash-advances/[id]/payments/route.ts` — GET payment history, POST manual payment (updates remainingBalance, transitions PARTIALLY_PAID→FULLY_PAID)

### Step 7: KPI API Routes
- [x] `api/kpi/definitions/route.ts` — GET list (activeOnly filter), POST create
- [x] `api/kpi/definitions/[id]/route.ts` — GET, PUT, DELETE (soft delete: isActive=false)
- [x] `api/kpi/records/route.ts` — GET with filters (definition, employee, department, periodType)
- [x] `api/kpi/records/bulk/route.ts` — POST bulk upsert

### Step 8: Reports API Route
- [x] `api/reports/[type]/route.ts` — single dynamic route for 9 report types
- [x] `lib/csv-utils.ts` — `toCsv(rows, columns)` with proper CSV escaping
- [x] Report types: employee-directory, attendance, payroll, inventory, low-stock, sales, kpi, cash-advances, expiring-documents
- [x] Each report: permission-checked, Prisma query with filters, `format=csv` triggers CSV download

### Step 9: Sidebar Navigation
- [x] HR group: added Payroll (Banknote icon), Cash Advances (HandCoins icon)
- [x] Operations group: added KPI Tracking (Target icon)
- [x] System group: added Reports (FileBarChart icon) before Settings

### Step 10: Payroll Pages
- [x] `payroll/page.tsx` — periods list with status filter, pagination
- [x] `payroll/new/page.tsx` — create period form (name, date range, notes)
- [x] `payroll/[id]/page.tsx` — period detail: summary cards (status, employees, gross, net), employee records table, action buttons (Compute/Recompute/Approve/Mark Paid), individual record adjustment dialog, delete confirmation

### Step 11: Cash Advances Pages
- [x] `cash-advances/page.tsx` — list with status filter, summary cards (pending count, outstanding balance, total records), pagination
- [x] `cash-advances/new/page.tsx` — request form (employee select, amount, reason)
- [x] `cash-advances/[id]/page.tsx` — detail with info cards, approve/reject/disburse/cancel actions, payment history table, record payment dialog

### Step 12: KPI Pages
- [x] `kpi/page.tsx` — KPI records dashboard with definition/period filters, achievement % badges (green/red)
- [x] `kpi/definitions/page.tsx` — definitions CRUD with create/edit dialog, deactivate confirmation

### Step 13: Reports Pages
- [x] `reports/page.tsx` — hub with 9 report cards, permission-filtered
- [x] `reports/[type]/page.tsx` — dynamic viewer with date filters (where applicable), data table, CSV export button

### Step 14: Dashboard Updates
- [x] 3 new metric cards: Pending Payroll, Outstanding Cash Advances, KPI Achievement
- [x] New alert: pending cash advances needing approval
- [x] 2 new quick actions: New Payroll Period, View Reports
- [x] Updated grid layout for 6 quick actions
- [x] Dashboard API updated with 4 new queries (payroll count, CA balance, CA pending count, KPI records)

### Step 15: StatusBadge & Audit Log Enhancements
- [x] 5 new StatusBadge entries: PARTIALLY_PAID (amber outline), FULLY_PAID (emerald), COMPUTED (blue outline), ADJUSTED (purple outline), FINALIZED (emerald)
- [x] Audit log page: added PAYROLL/CASH_ADVANCE/KPI to module filter, added APPROVE/REJECT/COMPUTE/DISBURSE/PROCESS to action filter

### Step 16: Seed Data Updates
- [x] 3 KPI definitions (Sales Revenue, Customer Calls, Error Rate)
- [x] KPI records for sales employees (monthly, last month)
- [x] 3 cash advances: 1 PENDING, 1 PARTIALLY_PAID (with payment record), 1 FULLY_PAID (with payment record)
- [x] 1 payroll period (PAID, last month 1st half) with 5 finalized payroll records

---

## Build Status

- **TypeScript**: Zero errors (`npx tsc --noEmit` passes)
- **Next.js Build**: Passes (`npm run build` — compiled successfully, 40/40 static pages)
- **Database Migration**: Not yet run (requires PostgreSQL — run `npx prisma migrate dev --name phase2`)
- **Seed**: Not yet run (requires database)
- **Manual Testing**: Not yet started (requires database + dev server)

---

## File Inventory

| Category | Count | Key Files |
|----------|-------|-----------|
| Pages | 25 | Phase 1: 15 + Phase 2: Payroll (3), Cash Advances (3), KPI (2), Reports (2) |
| API Routes | 32 | Phase 1: 19 + Phase 2: Payroll (5), Cash Advances (3), KPI (4), Reports (1) |
| UI Components | 23 | shadcn/ui primitives (base-ui/react) |
| Layout | 3 | Sidebar, Topbar, PageHeader |
| Data Table | 3 | DataTable, ColumnHeader, Pagination |
| Shared | 4 | StatusBadge, ConfirmDialog, EmptyState, LoadingSkeleton |
| Cards | 1 | MetricCard |
| Lib/Utils | 9 | db, auth, permissions, audit, upload, api-utils, utils, payroll-compute, csv-utils |
| Validators | 11 | Phase 1: 8 + Phase 2: payroll, cash-advance, kpi |
| Hooks | 3 | useCurrentUser, usePermissions, useDebounce |
| Prisma | 2 | schema.prisma (14 models, 10 enums), seed.ts (Phase 1 + Phase 2 data) |

---

## Tech Stack Details

- **Next.js 16.1.6** (App Router, Turbopack)
- **Tailwind CSS v4** with `@tailwindcss/postcss`
- **shadcn/ui v4** (base-ui/react primitives, NOT Radix)
- **Prisma v6.19** (PostgreSQL)
- **NextAuth v5 beta** (Auth.js, JWT sessions)
- **Zod v4** (uses `z.email()` standalone, `.issues` not `.errors`, `error` not `required_error`)
- **React Hook Form v7** + `@hookform/resolvers` (need `as any` on zodResolver due to Zod v4 `z.coerce` type inference)
- **TanStack Table v8**, **TanStack Query v5**
- **Recharts v3**

### Known Patterns / Gotchas
- **base-ui Button** uses `render` prop for composition (NOT `asChild`): `<Button render={<Link href="..." />}>`
- **base-ui Select** `onValueChange` receives `string | null` (need null check)
- **Zod v4 ZodError** has `.issues` array, not `.errors`
- **Zod v4 enum/coerce options** use `{ error: "..." }` not `{ required_error: "..." }`
- **Login page** needs `<Suspense>` wrapper around `useSearchParams()`
- **npm registry** may need `NODE_OPTIONS="--dns-result-order=ipv4first"` on this machine (IPv6 ECONNRESET)
- **Payroll computation** is pure logic in `lib/payroll-compute.ts` — no Prisma dependency, easy to unit test
- **Cash advance status flow**: PENDING → APPROVED → PARTIALLY_PAID → FULLY_PAID (with cancel/reject branches)
- **Reports API** uses a config-driven pattern — add new report types by adding to `reportConfigs` object

---

## Next Steps

### Immediate (before testing)
1. Set up PostgreSQL database
2. Run `npx prisma migrate dev --name phase2` (creates all Phase 1 + Phase 2 tables)
3. Run `npx prisma db seed`
4. Start dev server and verify all modules
5. Test payroll compute flow: create period → compute → adjust → approve → mark paid
6. Test cash advance lifecycle: create → approve → disburse → record payments
7. Test KPI definitions + records + achievement display
8. Test all 9 report types with CSV export

### Phase 3 (planned)
- Messaging center (email + SMS)
- AI assistant

### Phase 4 (planned)
- Multi-branch support
- Advanced analytics
- Workflow automation
- Mobile support

---

## Session Log

### Session 1 — 2026-03-16
**Focus:** Complete Phase 1 implementation (all 13 steps)
**Status:** COMPLETE
**Duration:** Single session
**Notes:**
- Initialized Next.js 16 project with TypeScript, Tailwind v4, App Router
- Resolved npm IPv6 connectivity issues (forced IPv4 DNS)
- Installed all dependencies — downgraded Prisma from v7 to v6 (v7 removed datasource URL from schema)
- Initialized shadcn/ui v4 with 23 components (base-ui/react primitives)
- Created Prisma schema: 8 models (User, Employee, Document, AttendanceRecord, InventoryItem, StockMovement, SaleRecord, AuditLog, Setting) + 6 enums
- Created seed script with 7 employees, 6 user accounts, 5 inventory items, 2 weeks of attendance/sales data
- Built auth system: NextAuth v5 Credentials provider, JWT sessions, middleware route protection
- Built RBAC: 8 roles (Owner→Employee), 26 permissions, static permission map
- Built layout shell: collapsible sidebar, topbar, PageHeader, mobile responsive
- Built reusable component kit: DataTable, MetricCard, StatusBadge, ConfirmDialog, EmptyState, LoadingSkeleton
- Built all 6 module frontends: Employees, Documents, Attendance, Inventory, Sales, Dashboard
- Built Settings (General + Users + Roles tabs) and Audit Log viewer
- Built 19 API routes with Zod validation, permission checks, and audit logging
- Fixed TypeScript errors: Zod v4 API differences, base-ui Select null handling, hookform resolver type mismatch, Recharts formatter types
- Final build: zero TypeScript errors, successful Next.js production build

### Session 2 — 2026-03-16
**Focus:** Complete Phase 2 implementation (all 16 steps)
**Status:** COMPLETE
**Duration:** Single session
**Notes:**
- Extended Prisma schema: 6 new models (PayrollPeriod, PayrollRecord, CashAdvance, CashAdvancePayment, KpiDefinition, KpiRecord) + 4 new enums
- Added 12 new permissions across all 8 roles with appropriate access levels
- Added 4 new audit actions (COMPUTE, FINALIZE, DISBURSE, PROCESS) + 2 new modules (KPI, REPORT)
- Built pure payroll computation engine (`lib/payroll-compute.ts`) — base pay proration, late/undertime deductions, overtime at 1.25x, cash advance auto-deduction
- Built 13 new API routes: payroll CRUD + compute + records + adjust, cash advances with full lifecycle (approve/reject/disburse/cancel/payments), KPI definitions + records + bulk upsert, dynamic reports endpoint for 9 report types
- Built CSV export utility (`lib/csv-utils.ts`) with proper field escaping
- Built 10 new pages: payroll list/create/detail, cash advances list/create/detail, KPI dashboard + definitions management, reports hub + dynamic viewer
- Updated sidebar with 4 new nav items (Payroll, Cash Advances, KPI Tracking, Reports)
- Updated dashboard: 3 new metric cards, pending CA alert, 2 new quick actions
- Added 5 new StatusBadge entries (PARTIALLY_PAID, FULLY_PAID, COMPUTED, ADJUSTED, FINALIZED)
- Updated audit log filters with new modules and actions
- Extended seed data: 3 KPI definitions, KPI records, 3 cash advances in various states with payments, 1 paid payroll period with 5 employee records
- Final build: zero TypeScript errors, successful Next.js production build (40/40 static pages)
