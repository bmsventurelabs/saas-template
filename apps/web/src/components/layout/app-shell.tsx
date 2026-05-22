import * as React from "react"
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@workspace/ui/components/sidebar"
import { Separator } from "@workspace/ui/components/separator"
import { AppSidebar } from "./app-sidebar"
import { UserNav } from "./user-nav"
import { Outlet, useLocation } from "@tanstack/react-router"

export function AppShell({ children }: { children?: React.ReactNode }) {
  const location = useLocation()

  const getPageTitle = () => {
    const segments = location.pathname.split("/").filter(Boolean)
    if (segments.length === 0) return "Dashboard"
    
    const segment = segments[0]
    return segment.charAt(0).toUpperCase() + segment.slice(1)
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="h-svh overflow-hidden">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border/40 bg-background/80 px-6 backdrop-blur-md transition-all duration-200">
          <div className="flex h-full items-center gap-4">
            <SidebarTrigger className="-ml-1 cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95" />
            <Separator orientation="vertical" className="h-full bg-border/40" />
            <div className="text-sm font-semibold tracking-tight text-foreground/90 transition-all duration-200">
              {getPageTitle()}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <UserNav />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-background/50">
          {children ? children : <Outlet />}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

