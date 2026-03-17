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

## Phase 3 Implementation Checklist

Last Updated: 2026-03-17

### Step 1: Prisma Schema — New Models & Enums
- [x] 3 new enums: MessageChannel, MessageStatus, ConversationRole
- [x] 5 new models: MessageTemplate, Message, MessageBatch, AiConversation, AiMessage
- [x] New relations on User (sentMessages, createdBatches, aiConversations)
- [x] New relations on Employee (messages)
- [x] MessageBatch → Message one-to-many for bulk send tracking

### Step 2: Permissions & Audit Constants
- [x] 5 new permissions: messaging (4: view, send, bulk-send, templates), ai-assistant (1: view)
- [x] Role updates: OWNER/ADMIN (all 5), HR (messaging view/send/bulk-send + ai), SALES_MANAGER/TEAM_LEAD (messaging view/send + ai)
- [x] 3 new AuditAction constants: SEND, BULK_SEND, CANCEL
- [x] 4 new AuditModule constants: MESSAGE, MESSAGE_TEMPLATE, MESSAGE_BATCH, AI_ASSISTANT

### Step 3: Sidebar Navigation
- [x] New "Communication" nav group between Operations and System
- [x] Messaging (MessageSquare icon) — permission: messaging:view
- [x] AI Assistant (Bot icon) — permission: ai-assistant:view

### Step 4: Zod Validators
- [x] `validators/messaging.ts` — createMessage, createBulkMessage, createTemplate, updateTemplate (with email subject refine)
- [x] `validators/ai-assistant.ts` — sendMessage (1-2000 chars, optional conversationId)
- [x] Barrel exports updated in `validators/index.ts`

### Step 5: Messaging API Routes
- [x] `api/messaging/route.ts` — GET list (paginated, channel/status filters, includes recipient + sentBy), POST send single message (employee contact lookup, SENT for demo)
- [x] `api/messaging/[id]/route.ts` — GET message detail with full includes
- [x] `api/messaging/bulk/route.ts` — POST bulk send (creates MessageBatch + individual Messages in transaction, skips employees missing contact)
- [x] `api/messaging/templates/route.ts` — GET list (filterable by channel), POST create template
- [x] `api/messaging/templates/[id]/route.ts` — GET, PUT, DELETE (soft-delete if template used by messages)
- [x] Audit logging on all write operations

### Step 6: Messaging Page
- [x] `messaging/page.tsx` — tabbed UI with 4 sections:
  - Send Message: channel select, employee select with contact validation, template select (auto-fills body/subject), subject (email only), body textarea, confirmation dialog
  - History: paginated table with channel/status filters, view detail dialog
  - Templates: CRUD table with create/edit dialog, delete confirmation
  - Bulk Send: channel select, employee multi-select with checkboxes (search, select/deselect all), missing-contact warnings, template support, confirmation dialog
- [x] StatusBadge updated with QUEUED and SENDING status entries

### Step 7: AI Context Builder
- [x] `lib/ai-context.ts` — server-side rule-based assistant querying real Prisma data
- [x] 8 intent categories: employee summary, attendance overview, payroll status, inventory alerts, sales summary, cash advance status, KPI overview, general help
- [x] Permission-aware: checks user role before querying data types
- [x] Employee-scoped: EMPLOYEE role users see only their own data
- [x] Practical business language with actionable next steps

### Step 8: AI Assistant API Routes
- [x] `api/ai-assistant/route.ts` — GET list user's conversations (with message count + last preview), POST send message (create/get conversation, save user + assistant messages, auto-title)
- [x] `api/ai-assistant/[id]/route.ts` — GET conversation with all messages, DELETE with ownership check + audit log

### Step 9: AI Assistant Page
- [x] `ai-assistant/page.tsx` — full chat interface:
  - Two-panel layout: collapsible conversation sidebar + main chat area
  - Conversation list with new chat button, delete via kebab menu
  - Chat messages with user/assistant avatars, timestamps, auto-scroll
  - Input: auto-expanding textarea, Enter to send / Shift+Enter newline, loading state
  - Welcome screen with suggestion chips (Employee overview, Attendance today, Low stock items, etc.)
  - Optimistic updates + typing indicator
  - Structured message renderer (titles, headers, lists)

---

## Phase 4 Implementation Checklist

Last Updated: 2026-03-17

### Step 1: Prisma Schema — New Models, Enums & Field Additions
- [x] 3 new enums: WorkflowTrigger, LeaveType, LeaveRequestStatus
- [x] 7 new models: Branch, BranchSetting, LeaveRequest, WorkflowRule, WorkflowLog, AnalyticsSnapshot
- [x] `branchId` (nullable) added to: User, Employee, AttendanceRecord, InventoryItem, SaleRecord, PayrollPeriod
- [x] New relations on User (branch, reviewedLeaveRequests)
- [x] New relations on Employee (branch, leaveRequests)

### Step 2: Auth/JWT — Branch Context
- [x] `activeBranchId` added to JWT token and session
- [x] JWT callback handles `trigger === "update"` for branch switching
- [x] NextAuth type declarations updated
- [x] `useCurrentUser` hook exposes `activeBranchId` and `updateSession`

### Step 3: Permissions & Audit Constants
- [x] 18 new permissions: branches (5), workflows (4), leave (4), self-service (2), analytics (2), leave:request
- [x] Role updates across all 8 roles with appropriate access levels
- [x] 3 new AuditAction constants: REQUEST, SWITCH_BRANCH, TRIGGER
- [x] 5 new AuditModule constants: BRANCH, LEAVE_REQUEST, SELF_SERVICE, WORKFLOW, ANALYTICS

### Step 4: Sidebar Navigation
- [x] Leave Requests under HR group
- [x] Self-Service nav group (My Profile)
- [x] Analytics, Automations, Branches under System group

### Step 5: Branch Management
- [x] `validators/branch.ts` — create/update branch schemas
- [x] `api/branches/route.ts` — GET list, POST create (auto-generate code)
- [x] `api/branches/[id]/route.ts` — GET, PUT, DELETE
- [x] `api/auth/switch-branch/route.ts` — POST switch active branch
- [x] `components/layout/branch-switcher.tsx` — topbar dropdown
- [x] Topbar updated with BranchSwitcher
- [x] `branches/page.tsx`, `branches/new/page.tsx`, `branches/[id]/page.tsx`

### Step 6: Branch Filter Retrofit
- [x] `getBranchFilter()` helper in api-utils.ts
- [x] Branch filtering added to: employees, attendance, inventory, sales, payroll, cash-advances, dashboard, reports API routes
- [x] POST routes set `branchId` on created records

### Step 7: Employee Self-Service
- [x] `api/self-service/profile/route.ts` — GET/PUT own profile
- [x] `api/self-service/attendance/route.ts` — GET own attendance
- [x] `api/self-service/payslips/route.ts` — GET own payroll records
- [x] `api/self-service/documents/route.ts` — GET own documents
- [x] `self-service/page.tsx` — dashboard with cards and quick links
- [x] `self-service/profile/page.tsx` — edit phone/address/emergency contact
- [x] `self-service/attendance/page.tsx` — month/year selector, summary cards, table
- [x] `self-service/payslips/page.tsx` — payslip list with breakdown dialog
- [x] `self-service/documents/page.tsx` — document list with expiry highlighting
- [x] `self-service/cash-advances/page.tsx` — own cash advances with summary

### Step 8: Leave Management
- [x] `validators/leave.ts` — create/review leave request schemas
- [x] `api/leave-requests/route.ts` — GET list (own/all based on permission), POST create
- [x] `api/leave-requests/[id]/route.ts` — GET, PUT approve/reject, DELETE cancel
- [x] `leave/page.tsx` — permission-aware list with approve/reject/cancel actions
- [x] `leave/new/page.tsx` — submit form with type, dates, reason, day count

### Step 9: Workflow Automation
- [x] `validators/workflow.ts` — create/update workflow rule schemas
- [x] `lib/workflow-engine.ts` — trigger handlers (LOW_STOCK, ATTENDANCE_MISSING, PAYROLL_DUE, DOCUMENT_EXPIRING, LEAVE_REQUESTED, DAILY_SCHEDULE), action executor
- [x] `api/workflows/route.ts` — GET list, POST create
- [x] `api/workflows/[id]/route.ts` — GET, PUT, DELETE
- [x] `api/workflows/[id]/test/route.ts` — POST dry-run
- [x] `api/workflows/logs/route.ts` — GET execution history
- [x] `api/cron/workflows/route.ts` — POST cron endpoint (CRON_SECRET auth)
- [x] `workflows/page.tsx` — rules list with trigger type filter
- [x] `workflows/new/page.tsx` — create form with conditions/actions builders
- [x] `workflows/[id]/page.tsx` — detail/edit, test run, execution logs

### Step 10: Advanced Analytics
- [x] `lib/analytics-compute.ts` — computeSalesTrend, computeAttendanceTrend, computePayrollSummary, computeInventoryHealth, computeOverviewMetrics, computePeriodComparison
- [x] `components/charts/trend-chart.tsx` — reusable area/line/bar chart
- [x] `components/charts/comparison-chart.tsx` — overlay two periods
- [x] `components/charts/metric-sparkline.tsx` — mini inline chart
- [x] `api/analytics/overview/route.ts` — GET cross-module overview
- [x] `api/analytics/trends/route.ts` — GET time-series data by module
- [x] `api/analytics/comparisons/route.ts` — GET period comparisons
- [x] `api/analytics/snapshots/route.ts` — GET/POST analytics snapshots
- [x] `analytics/page.tsx` — dashboard with metric cards + sparklines
- [x] `analytics/trends/page.tsx` — trend explorer with module tabs + period presets
- [x] `analytics/comparisons/page.tsx` — period comparison with overlay charts

### Step 11: PWA Support
- [x] `app/manifest.ts` — PWA manifest (standalone, BizOps, theme color)

---

## Build Status

- **TypeScript**: Zero errors (`npx tsc --noEmit` passes)
- **Next.js Build**: Passes (`npm run build` — compiled successfully, all pages)
- **Database Migration**: Not yet run (requires PostgreSQL — run `npx prisma migrate dev --name phase4`)
- **Seed**: Not yet run (requires database)
- **Manual Testing**: Not yet started (requires database + dev server)

---

## File Inventory

| Category | Count | Key Files |
|----------|-------|-----------|
| Pages | 43 | Phase 1: 15, Phase 2: 10, Phase 3: 2, Phase 4: 16 (branches 3, self-service 6, leave 2, workflows 3, analytics 3) |
| API Routes | 57 | Phase 1: 19, Phase 2: 13, Phase 3: 7, Phase 4: 18 (branches 3, self-service 4, leave 2, workflows 5, analytics 4, cron 1) |
| UI Components | 23 | shadcn/ui primitives (base-ui/react) |
| Layout | 4 | Sidebar, Topbar, PageHeader, BranchSwitcher |
| Data Table | 3 | DataTable, ColumnHeader, Pagination |
| Shared | 4 | StatusBadge, ConfirmDialog, EmptyState, LoadingSkeleton |
| Cards | 1 | MetricCard |
| Charts | 3 | TrendChart, ComparisonChart, MetricSparkline |
| Lib/Utils | 12 | db, auth, permissions, audit, upload, api-utils, utils, payroll-compute, csv-utils, ai-context, workflow-engine, analytics-compute |
| Validators | 16 | Phase 1: 8, Phase 2: 3, Phase 3: 2, Phase 4: 3 (branch, leave, workflow) |
| Hooks | 3 | useCurrentUser, usePermissions, useDebounce |
| Prisma | 2 | schema.prisma (26 models, 16 enums), seed.ts |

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
2. Run `npx prisma migrate dev --name full-platform` (creates all Phase 1-4 tables)
3. Run `npx prisma db seed` (update seed with branch + workflow data)
4. Start dev server and verify all modules
5. Test multi-branch: create branches, switch branches, verify data filtering
6. Test self-service portal: profile view/edit, attendance, payslips, documents
7. Test leave management: request, approve, reject, cancel
8. Test workflow automation: create rules, test run, cron endpoint
9. Test analytics: overview, trends, comparisons
10. Test payroll compute flow end-to-end
11. Test messaging center (individual + bulk send)
12. Test AI assistant chat with real data

### Future Enhancements
- Real email/SMS integration (currently demo/simulated)
- Real AI integration (currently rule-based)
- Service worker for offline PWA support
- Advanced workflow conditions (complex expressions, approval chains)
- Multi-step workflow automation
- Employee self-service photo upload
- Mobile-optimized table card layouts
- Notification center (in-app notifications)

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

### Session 3 — 2026-03-17
**Focus:** Complete Phase 3 implementation (all 9 steps)
**Status:** COMPLETE
**Duration:** Single session
**Notes:**
- Extended Prisma schema: 5 new models (MessageTemplate, Message, MessageBatch, AiConversation, AiMessage) + 3 new enums (MessageChannel, MessageStatus, ConversationRole)
- Added 5 new permissions across roles with appropriate access levels
- Added 3 new audit actions (SEND, BULK_SEND, CANCEL) + 4 new modules (MESSAGE, MESSAGE_TEMPLATE, MESSAGE_BATCH, AI_ASSISTANT)
- Added "Communication" nav group to sidebar with Messaging and AI Assistant links
- Built Messaging Center: tabbed UI (Send Message, History, Templates, Bulk Send), 5 API routes, template CRUD with soft-delete, bulk send with batch tracking, employee contact validation
- Built AI Assistant: rule-based context builder querying real Prisma data across 8 intent categories, full chat interface with two-panel layout, conversation management, suggestion chips, optimistic updates
- Used parallel agent deployment for Messaging Center and AI Assistant to speed up development
- Fixed base-ui Select onValueChange null-check issues in messaging page
- Regenerated Prisma client for new models
- Final build: zero TypeScript errors, successful Next.js production build

### Session 4 — 2026-03-17
**Focus:** Complete Phase 4 implementation (all 11 steps)
**Status:** COMPLETE
**Duration:** Single session
**Notes:**
- Extended Prisma schema: 7 new models (Branch, BranchSetting, LeaveRequest, WorkflowRule, WorkflowLog, AnalyticsSnapshot) + 3 new enums + branchId added to 6 existing models
- Added 18 new permissions across all 8 roles
- Updated auth/JWT with activeBranchId for branch context switching
- Built multi-branch support: Branch CRUD, branch switcher in topbar, getBranchFilter helper retrofitted into 8 existing API routes
- Built employee self-service portal: 6 pages (dashboard, profile, attendance, payslips, documents, cash advances) + 4 API routes
- Built leave management: leave request CRUD with approve/reject flow, 2 pages + 2 API routes
- Built workflow automation engine: 6 trigger types, action executor, cron endpoint, CRUD pages with condition/action builders
- Built advanced analytics: compute engine for 4 modules, 3 chart components, 4 API routes, 3 pages (dashboard, trend explorer, period comparison)
- Added PWA manifest for "Add to Home Screen" support
- Used parallel agent deployment (8 agents total across 2 rounds) to speed up development
- Fixed TypeScript issues: Recharts formatter types, Zod v4 record syntax, Prisma JSON field types
- Final build: zero TypeScript errors, successful Next.js production build (43 pages, 57 API routes)
