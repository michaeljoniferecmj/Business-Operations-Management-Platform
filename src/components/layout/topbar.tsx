"use client"

import { useState } from "react"
import { Menu, LogOut, Building2 } from "lucide-react"
import { signOut } from "next-auth/react"

import { cn } from "@/lib/utils"
import { useCurrentUser } from "@/hooks/use-current-user"
import { usePermissions } from "@/hooks/use-permissions"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { SidebarNav } from "@/components/layout/sidebar"
import { BranchSwitcher } from "@/components/layout/branch-switcher"

function formatRole(role: string): string {
  return role
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function getInitial(name: string): string {
  return name.charAt(0).toUpperCase()
}

interface TopbarProps {
  className?: string
}

export function Topbar({ className }: TopbarProps) {
  const { user } = useCurrentUser()
  const { can } = usePermissions()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <header
      className={cn(
        "flex h-14 items-center border-b bg-background px-4",
        className
      )}
    >
      {/* Mobile menu button */}
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={() => setMobileMenuOpen(true)}
      >
        <Menu className="size-5" />
        <span className="sr-only">Open menu</span>
      </Button>

      {/* Mobile sidebar sheet */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="border-b px-4 py-3">
            <SheetTitle className="flex items-center gap-2">
              <Building2 className="size-5 text-primary" />
              <span className="text-sm font-semibold">Business Ops</span>
            </SheetTitle>
          </SheetHeader>
          <div onClick={() => setMobileMenuOpen(false)}>
            <SidebarNav />
          </div>
        </SheetContent>
      </Sheet>

      {/* Company name */}
      <div className="ml-2 hidden text-sm font-medium text-muted-foreground lg:block">
        Business Operations Platform
      </div>

      {/* Branch switcher */}
      {can("branches:switch") && (
        <div className="ml-4 hidden sm:block">
          <BranchSwitcher />
        </div>
      )}

      {/* Right side: user info + logout */}
      <div className="ml-auto flex items-center gap-3">
        {user && (
          <>
            <div className="flex items-center gap-2">
              <Avatar size="sm">
                <AvatarFallback className="text-xs font-medium">
                  {getInitial(user.name)}
                </AvatarFallback>
              </Avatar>
              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-sm font-medium">{user.name}</span>
                <Badge variant="secondary" className="text-[0.65rem]">
                  {formatRole(user.role)}
                </Badge>
              </div>
            </div>

            <Separator orientation="vertical" className="h-5" />

            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => signOut({ callbackUrl: "/login" })}
            >
              <LogOut className="size-4" />
              <span className="sr-only">Log out</span>
            </Button>
          </>
        )}
      </div>
    </header>
  )
}
