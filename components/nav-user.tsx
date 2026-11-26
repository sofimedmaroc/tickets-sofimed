"use client"

import Link from "next/link"
import { useSidebar } from "@/components/ui/sidebar"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { Bell, ChevronDown, LogOut, UserRound } from "lucide-react"

type NavUserProps = {
  user: {
    name: string
    email: string
    avatar: string | null
    role?: string
  }
  variant?: "sidebar" | "header"
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "U"
  return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase()
}

function getRoleLabel(role?: string) {
  if (role === "admin") return "Administrateur"
  if (role === "manager") return "Responsable"
  if (role === "agent") return "Agent support"
  return role || "Utilisateur"
}

export function NavUser({ user, variant = "sidebar" }: NavUserProps) {
  const { isMobile } = useSidebar()
  const initials = getInitials(user.name)

  return (
    <DropdownMenu>
      {variant === "sidebar" ? (
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                tooltip={isMobile ? undefined : { children: "Compte utilisateur", hidden: false }}
                aria-label={`Ouvrir le menu de ${user.name}`}
                className={isMobile
                  ? "h-12 w-full justify-start gap-3 rounded-lg border border-[#E5E7EB] bg-white px-2.5 transition-colors duration-150 ease-out hover:bg-slate-50 data-[state=open]:bg-[#EFF6FF]"
                  : "mx-auto size-11 justify-center rounded-lg border border-[#E5E7EB] bg-white p-1 transition-colors duration-150 ease-out hover:bg-slate-50 data-[state=open]:bg-[#EFF6FF] group-data-[collapsible=icon]:size-11!"}
              >
                <Avatar className="size-8 rounded-full">
                  <AvatarImage src={user.avatar || undefined} alt="" />
                  <AvatarFallback className="rounded-full bg-blue-50 text-xs font-semibold text-blue-700">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                {isMobile && (
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm font-medium text-slate-800">{user.name}</span>
                    <span className="block truncate text-xs text-slate-500">{user.role ? getRoleLabel(user.role) : user.email}</span>
                  </span>
                )}
              </SidebarMenuButton>
            </DropdownMenuTrigger>
          </SidebarMenuItem>
        </SidebarMenu>
      ) : (
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Ouvrir le menu de ${user.name}`}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-transparent px-2 transition-colors duration-150 ease-out hover:border-[#E5E7EB] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30"
          >
            <Avatar className="size-8 rounded-full border border-[#E5E7EB]">
              <AvatarImage src={user.avatar || undefined} alt="" />
              <AvatarFallback className="rounded-full bg-blue-50 text-xs font-semibold text-blue-700">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="hidden max-w-36 text-left sm:block">
              <span className="block truncate text-sm font-medium text-slate-800">{user.name}</span>
              <span className="block truncate text-xs text-slate-500">{user.email}</span>
            </span>
            <ChevronDown className="hidden size-4 text-slate-500 sm:block" strokeWidth={1.75} />
          </button>
        </DropdownMenuTrigger>
      )}
      <DropdownMenuContent
        align="end"
        side={variant === "header" || isMobile ? "bottom" : "right"}
        sideOffset={8}
        className="w-64 rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-lg shadow-slate-900/10"
      >
        <DropdownMenuLabel className="px-3 py-2 font-normal">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar className="size-9 shrink-0 rounded-full">
              <AvatarImage src={user.avatar || undefined} alt="" />
              <AvatarFallback className="rounded-full bg-blue-50 text-xs font-semibold text-blue-700">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.role ? `${getRoleLabel(user.role)} · ${user.email}` : user.email}</p>
            </div>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-slate-100" />
        <DropdownMenuItem asChild className="cursor-pointer rounded-lg px-3 py-2 text-sm focus:bg-blue-50 focus:text-blue-700">
          <Link href="/dashboard/profile">
            <UserRound className="size-4" strokeWidth={1.75} />
            Mon profil
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="cursor-pointer rounded-lg px-3 py-2 text-sm focus:bg-blue-50 focus:text-blue-700">
          <Link href="/dashboard/tickets">
            <Bell className="size-4" strokeWidth={1.75} />
            Suivi des tickets
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-slate-100" />
        <DropdownMenuItem
          asChild
          className="cursor-pointer rounded-lg px-3 py-2 text-sm text-red-600 focus:bg-red-50 focus:text-red-700"
        >
          <form action="/auth/logout" method="post">
            <button type="submit" className="flex w-full items-center gap-2 text-left">
              <LogOut className="size-4" strokeWidth={1.75} />
              Déconnexion
            </button>
          </form>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
