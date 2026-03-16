# Architecture Overview

## Tech Stack
- **Framework:** Next.js 16.1.6 (App Router, TypeScript, Turbopack)
- **Database:** PostgreSQL + Prisma v6.19 ORM
- **Auth:** NextAuth.js v5 beta (Auth.js) with Credentials provider, JWT sessions
- **UI:** shadcn/ui v4 (@base-ui/react primitives) + Tailwind CSS v4
- **Tables:** TanStack Table v8
- **Charts:** Recharts v3
- **Forms:** React Hook Form v7 + Zod v4
- **Data Fetching:** TanStack Query v5 (client), Prisma direct (server/API)
- **Icons:** Lucide React

## Project Structure

```
src/
  app/(auth)/login/               # Login page (Suspense-wrapped)
  app/(dashboard)/                # All authenticated pages
    page.tsx                      # Dashboard (metric cards, charts, alerts, quick actions)
    employees/                    # Employee list, new, detail/edit (tabbed)
    documents/                    # Global documents overview
    attendance/                   # Attendance log + manual record entry
    inventory/                    # Item list, new, detail + stock movements
    sales/                        # Sales overview + new entry
    payroll/                      # Period list, new, detail (compute/approve/adjust)
    cash-advances/                # List, new, detail (approve/disburse/payments)
    kpi/                          # Records dashboard, definitions management
    reports/                      # Hub + dynamic viewer per report type
    settings/                     # General settings, Users, Roles (tabbed)
    audit-log/                    # Audit log viewer
  app/api/
    auth/[...nextauth]/           # NextAuth handler
    employees/                    # CRUD + [id]/documents
    documents/                    # Global list + [id] delete
    upload/                       # Multipart file upload
    attendance/                   # CRUD + [id] update
    inventory/                    # CRUD + [id] + movements
    sales/                        # CRUD + summary endpoint
    payroll/                      # CRUD + [id]/compute + [id]/records + [id]/records/[recordId]
    cash-advances/                # CRUD + [id] actions + [id]/payments
    kpi/definitions/              # CRUD + [id]
    kpi/records/                  # GET filtered + bulk upsert
    reports/[type]/               # Dynamic report endpoint (9 types, CSV export)
    dashboard/                    # Aggregation endpoint (Phase 1 + Phase 2 metrics)
    settings/                     # Key-value settings
    users/                        # CRUD + [id]
    audit-log/                    # Paginated log viewer
  components/
    ui/                           # 23 shadcn/ui primitives (base-ui/react)
    layout/                       # sidebar, topbar, page-header
    data-table/                   # DataTable, ColumnHeader, Pagination
    cards/                        # MetricCard
    shared/                       # StatusBadge, ConfirmDialog, EmptyState, LoadingSkeleton
    providers.tsx                 # SessionProvider + QueryClientProvider + Toaster
  lib/
    db.ts                         # Prisma singleton
    auth.ts                       # NextAuth config (Credentials, JWT callbacks)
    permissions.ts                # Static RBAC: 8 roles, 38 permissions
    audit.ts                      # createAuditLog() — non-throwing, 10 actions, 10 modules
    upload.ts                     # Local filesystem upload (10MB max)
    api-utils.ts                  # requirePermission, handleApiError, jsonResponse
    payroll-compute.ts            # Pure payroll computation (no Prisma deps)
    csv-utils.ts                  # CSV generation with field escaping
    utils.ts                      # cn() class merge utility
    validators/                   # 11 Zod schemas + barrel export
  hooks/
    use-current-user.ts           # Session user with role
    use-permissions.ts            # can() / canAny() permission checks
    use-debounce.ts               # Debounce hook
  types/
    next-auth.d.ts                # NextAuth session type augmentation
  middleware.ts                   # Route protection (redirect to /login)
prisma/
  schema.prisma                   # 14 models, 10 enums, 1 Setting KV table
  seed.ts                         # Sample data: 7 employees, 6 users, inventory, attendance, sales, payroll, cash advances, KPIs
docs/
  PROGRESS.md                     # Progress tracking & session log
  ARCHITECTURE.md                 # This file
```

## Key Patterns

### API Route Pattern
Every API route follows: `requirePermission()` → Zod `.parse()` → Prisma query → `createAuditLog()` → `jsonResponse()`

### Response Shape
- Lists: `{ data, total, page, pageSize }`
- Single: `{ data }`
- Errors: `{ error }`

### RBAC
Static permission map (not DB-driven) in `lib/permissions.ts`:
- **Owner/Admin**: Full access (38 permissions)
- **HR**: Employees, documents, attendance, kpi:view, reports:view
- **Payroll Staff**: View employees + attendance, payroll CRUD/process, cash-advances view/create, reports:view
- **Inventory Staff**: Inventory CRUD + adjustments
- **Sales Manager**: Sales CRUD + view employees/inventory, kpi all, reports:view
- **Team Lead**: View employees, create attendance/sales, kpi:view, reports:view
- **Employee**: View dashboard, attendance, sales, cash-advances:view (own only)

### File Uploads
Local filesystem (`public/uploads/`) for MVP. Abstracted in `lib/upload.ts` with unique filenames, 10MB limit, and path traversal protection. Designed for easy S3 swap.

### Forms
Zod schemas in `lib/validators/` used by both client forms (via `@hookform/resolvers`) and API routes. Note: `zodResolver(schema) as any` is needed due to Zod v4 + hookform type inference mismatch.

### Component Library
shadcn/ui v4 uses `@base-ui/react` (NOT Radix). Key differences:
- Button composition: `render={<Link href="..." />}` (not `asChild`)
- Select `onValueChange`: receives `string | null` (must null-check)
- Dialog: uses `Popup` internally (same API surface as Radix Dialog externally)

## Database Schema

| Model | Purpose | Key Relations |
|-------|---------|---------------|
| User | Auth accounts | → Employee (optional 1:1), → PayrollPeriod (creator/approver), → CashAdvance (approver) |
| Employee | Staff records | → Documents, Attendance, Sales, StockMovements, PayrollRecords, CashAdvances, KpiRecords |
| Document | Employee files | → Employee |
| AttendanceRecord | Daily attendance | → Employee (unique per employee+date) |
| InventoryItem | Stock items | → StockMovements |
| StockMovement | Stock changes | → InventoryItem, Employee (performer) |
| SaleRecord | Sales entries | → Employee |
| PayrollPeriod | Payroll window | → User (creator/approver), → PayrollRecords |
| PayrollRecord | Per-employee payroll | → PayrollPeriod, → Employee, → CashAdvancePayments |
| CashAdvance | CA request lifecycle | → Employee, → User (approver), → CashAdvancePayments |
| CashAdvancePayment | Repayment record | → CashAdvance, → PayrollRecord (optional) |
| KpiDefinition | KPI template | → KpiRecords |
| KpiRecord | Actual KPI values | → KpiDefinition, → Employee (unique per definition+employee+period) |
| AuditLog | Action tracking | → User |
| Setting | Key-value config | Standalone |

### Payroll Computation Flow
1. Create PayrollPeriod (DRAFT)
2. Compute: for each active employee, fetch attendance + cash advance balance → `payroll-compute.ts` → upsert PayrollRecord (COMPUTED) → period becomes PROCESSING
3. Adjust: modify individual records (allowances, overtime, deductions) → record becomes ADJUSTED
4. Approve: finalize all records (FINALIZED) → period becomes APPROVED
5. Mark Paid: period becomes PAID

### Cash Advance Lifecycle
```
PENDING → APPROVED → PARTIALLY_PAID → FULLY_PAID
   ↓         ↓          (via payments)
REJECTED  CANCELLED
```
Disbursement sets `releasedAmount` and `remainingBalance`. Payments decrement `remainingBalance`. Payroll compute auto-deducts from oldest CAs first.

## Seed Credentials

| Email | Password | Role |
|-------|----------|------|
| owner@business.com | password123 | OWNER |
| sarah@business.com | password123 | ADMIN |
| james@business.com | password123 | HR |
| emily@business.com | password123 | SALES_MANAGER |
| david@business.com | password123 | INVENTORY_STAFF |
| maria@business.com | password123 | EMPLOYEE |
