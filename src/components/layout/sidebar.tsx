"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Building2,
  LayoutDashboard,
  Users,
  FileText,
  Clock,
  Package,
  TrendingUp,
  Settings,
  Shield,
  ChevronsLeft,
  ChevronsRight,
  Banknote,
  HandCoins,
  Target,
  FileBarChart,
  MessageSquare,
  Bot,
  GitBranch,
  Zap,
  BarChart3,
  CalendarOff,
  UserCircle,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import type { Permission } from "@/lib/permissions"
import { usePermissions } from "@/hooks/use-permissions"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  permission: Permission
}

interface NavGroup {
  title: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      {
        label: "Dashboard",
        href: "/",
        icon: LayoutDashboard,
        permission: "dashboard:view",
      },
    ],
  },
  {
    title: "HR",
    items: [
      {
        label: "Employees",
        href: "/employees",
        icon: Users,
        permission: "employees:view",
      },
      {
        label: "Documents",
        href: "/documents",
        icon: FileText,
        permission: "documents:view",
      },
      {
        label: "Attendance",
        href: "/attendance",
        icon: Clock,
        permission: "attendance:view",
      },
      {
        label: "Payroll",
        href: "/payroll",
        icon: Banknote,
        permission: "payroll:view",
      },
      {
        label: "Cash Advances",
        href: "/cash-advances",
        icon: HandCoins,
        permission: "cash-advances:view",
      },
      {
        label: "Leave Requests",
        href: "/leave",
        icon: CalendarOff,
        permission: "leave:view-own",
      },
    ],
  },
  {
    title: "Operations",
    items: [
      {
        label: "Inventory",
        href: "/inventory",
        icon: Package,
        permission: "inventory:view",
      },
      {
        label: "Sales",
        href: "/sales",
        icon: TrendingUp,
        permission: "sales:view",
      },
      {
        label: "KPI Tracking",
        href: "/kpi",
        icon: Target,
        permission: "kpi:view",
      },
    ],
  },
  {
    title: "Communication",
    items: [
      {
        label: "Messaging",
        href: "/messaging",
        icon: MessageSquare,
        permission: "messaging:view",
      },
      {
        label: "AI Assistant",
        href: "/ai-assistant",
        icon: Bot,
        permission: "ai-assistant:view",
      },
    ],
  },
  {
    title: "Self-Service",
    items: [
      {
        label: "My Profile",
        href: "/self-service",
        icon: UserCircle,
        permission: "self-service:view",
      },
    ],
  },
  {
    title: "System",
    items: [
      {
        label: "Reports",
        href: "/reports",
        icon: FileBarChart,
        permission: "reports:view",
      },
      {
        label: "Analytics",
        href: "/analytics",
        icon: BarChart3,
        permission: "analytics:view",
      },
      {
        label: "Automations",
        href: "/workflows",
        icon: Zap,
        permission: "workflows:view",
      },
      {
        label: "Branches",
        href: "/branches",
        icon: GitBranch,
        permission: "branches:view",
      },
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
        permission: "settings:view",
      },
      {
        label: "Audit Log",
        href: "/audit-log",
        icon: Shield,
        permission: "audit-log:view",
      },
    ],
  },
]

interface SidebarProps {
  collapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  className?: string
}

export function Sidebar({ collapsed, onCollapsedChange, className }: SidebarProps) {
  const [internalCollapsed, setInternalCollapsed] = useState(false)
  const pathname = usePathname()
  const { can } = usePermissions()

  const isCollapsed = collapsed ?? internalCollapsed
  const setIsCollapsed = onCollapsedChange ?? setInternalCollapsed

  function isActive(href: string): boolean {
    if (href === "/") {
      return pathname === "/"
    }
    return pathname === href || pathname.startsWith(href + "/")
  }

  return (
    <TooltipProvider>
      <aside
        className={cn(
          "flex h-full flex-col border-r bg-background transition-all duration-300",
          isCollapsed ? "w-16" : "w-64",
          className
        )}
      >
        {/* Logo / Brand */}
        <div
          className={cn(
            "flex h-14 items-center border-b px-3",
            isCollapsed ? "justify-center" : "gap-2"
          )}
        >
          <Building2 className="size-5 shrink-0 text-primary" />
          {!isCollapsed && (
            <span className="text-sm font-semibold tracking-tight">
              Business Ops
            </span>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3">
          {NAV_GROUPS.map((group, groupIndex) => {
            const visibleItems = group.items.filter((item) =>
              can(item.permission)
            )

            if (visibleItems.length === 0) return null

            return (
              <div key={group.title}>
                {groupIndex > 0 && (
                  <Separator className="mx-3 my-2" />
                )}

                {!isCollapsed && (
                  <div className="mb-1 px-3 py-1">
                    <span className="text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">
                      {group.title}
                    </span>
                  </div>
                )}

                <div className="space-y-0.5 px-2">
                  {visibleItems.map((item) => {
                    const Icon = item.icon
                    const active = isActive(item.href)

                    const linkContent = (
                      <Link
                        href={item.href}
                        className={cn(
                          "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium transition-colors",
                          "hover:bg-muted hover:text-foreground",
                          active
                            ? "bg-muted text-foreground"
                            : "text-muted-foreground",
                          isCollapsed && "justify-center px-0"
                        )}
                      >
                        <Icon className="size-4 shrink-0" />
                        {!isCollapsed && <span>{item.label}</span>}
                      </Link>
                    )

                    if (isCollapsed) {
                      return (
                        <Tooltip key={item.href}>
                          <TooltipTrigger render={<div />}>
                            {linkContent}
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            {item.label}
                          </TooltipContent>
                        </Tooltip>
                      )
                    }

                    return (
                      <div key={item.href}>{linkContent}</div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>

        {/* Collapse Toggle */}
        <div className="border-t p-2">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size={isCollapsed ? "icon" : "default"}
                  onClick={() => setIsCollapsed(!isCollapsed)}
                  className={cn(
                    "w-full",
                    isCollapsed ? "justify-center" : "justify-start gap-2"
                  )}
                />
              }
            >
              {isCollapsed ? (
                <ChevronsRight className="size-4" />
              ) : (
                <>
                  <ChevronsLeft className="size-4" />
                  <span>Collapse</span>
                </>
              )}
            </TooltipTrigger>
            {isCollapsed && (
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            )}
          </Tooltip>
        </div>
      </aside>
    </TooltipProvider>
  )
}

/** Standalone sidebar navigation content for use in mobile sheet */
export function SidebarNav() {
  const pathname = usePathname()
  const { can } = usePermissions()

  function isActive(href: string): boolean {
    if (href === "/") {
      return pathname === "/"
    }
    return pathname === href || pathname.startsWith(href + "/")
  }

  return (
    <nav className="flex flex-col py-3">
      {NAV_GROUPS.map((group, groupIndex) => {
        const visibleItems = group.items.filter((item) =>
          can(item.permission)
        )

        if (visibleItems.length === 0) return null

        return (
          <div key={group.title}>
            {groupIndex > 0 && (
              <Separator className="mx-3 my-2" />
            )}

            <div className="mb-1 px-3 py-1">
              <span className="text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">
                {group.title}
              </span>
            </div>

            <div className="space-y-0.5 px-2">
              {visibleItems.map((item) => {
                const Icon = item.icon
                const active = isActive(item.href)

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium transition-colors",
                      "hover:bg-muted hover:text-foreground",
                      active
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </div>
          </div>
        )
      })}
    </nav>
  )
}
