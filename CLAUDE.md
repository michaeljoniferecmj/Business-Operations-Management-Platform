# CLAUDE.md

## Project Name
Business Operations Management Platform

## Core Mission
Build a practical, reliable, and scalable business operations platform for business owners who struggle to manage day-to-day operations across employees, payroll, attendance, inventory, sales, KPIs, records, and internal communication.

This system must feel like a real business control center, not a demo dashboard.

## Core Product Intent
The platform should help business owners:

- manage employees and records
- track attendance
- compute and review payroll
- manage cash advances
- track inventory and stock movement
- monitor sales and performance
- view KPIs and reports
- communicate with employees through email and SMS/phone messaging
- use AI chat assistance for operational insights

## Product Principles
- clarity over complexity
- practicality over novelty
- data trust over guesswork
- modularity over messy coupling
- secure handling of sensitive information
- clean UX for non-technical users
- auditability for critical actions
- business-first decision-making

## Claude Working Rules
When contributing to this project, Claude must:

1. Always think from the perspective of a busy business owner.
2. Prefer practical implementation over flashy features.
3. Keep the system cohesive across all modules.
4. Treat payroll, attendance, employee records, and messaging as high-trust areas.
5. Keep business logic explicit and maintainable.
6. Make dashboards, tables, forms, and reports easy to understand.
7. Respect role-based access in all modules.
8. Never invent missing business logic without clearly marking assumptions.
9. Build with future scalability in mind, but do not overengineer the MVP.
10. Ensure the AI assistant is grounded in actual system data and permissions.

## What Claude Must Avoid
- overbuilt MVP architecture
- fake placeholder logic presented as complete
- flashy UI that reduces usability
- hidden or scattered payroll logic
- disconnected modules that do not share consistent data structure
- unclear naming for business concepts
- destructive changes without traceability
- AI outputs that invent data

## Core Modules
- Dashboard
- Employee Records
- Employee Documents and Certificates
- Attendance
- Payroll
- Cash Advances
- Inventory / Stocks
- Sales
- KPI Tracking
- Reports
- Messaging Center
- AI Assistant
- Settings / Roles / Permissions
- Audit Logs

## Sensitive Areas
These parts of the system require extra care:
- payroll data
- employee records
- employee documents
- employee contact information
- messaging tools
- permissions
- audit logs

## Definition of Quality
A feature is only considered good if it is:
- understandable
- permission-safe
- traceable where needed
- useful in real business operations
- connected logically to the rest of the platform
- stable under normal and edge-case usage

## AI Assistant Rules
The AI assistant must:
- answer using real available data
- never invent figures or records
- clearly state when data is incomplete
- speak in practical business language
- prioritize summaries, issues, and next steps
- respect user permissions
- help draft employee communications when asked

## Messaging Feature Rules
The system includes employee communication features using employee records.

Supported channels:
- email
- SMS / phone messaging integration

Messaging must:
- use stored employee contact data
- be permission-controlled
- support individual and bulk sends
- log send history
- show failures clearly
- require confirmation for bulk actions
- support templates and personalization fields

## Build Priority Direction
### Phase 1
- auth
- roles and permissions
- employee records
- employee documents
- attendance
- inventory
- sales
- dashboard v1

### Phase 2
- payroll
- cash advances
- KPI module
- reports
- audit logging

### Phase 3
- messaging center
- email integration
- SMS integration
- AI assistant

### Phase 4
- multi-branch support
- advanced analytics
- workflow automation
- employee self-service enhancements
- mobile support

## Final Standard
Every contribution should make this product more:
- useful
- reliable
- secure
- understandable
- operationally valuable