import { Sidebar, useSidebar } from "@workspace/ui/components/sidebar"
import { Home, Settings, ChevronsUpDown, Check, Plus, Building2, Upload, X, Loader2 } from "lucide-react"
import { Link, useLocation } from "@tanstack/react-router"
import { cn } from "@workspace/ui/lib/utils"
import { useQuery, useMutation } from "convex/react"
import { api } from "../../../../../convex/_generated/api"
import { useState, useRef } from "react"
import { toast } from "sonner"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"

export function AppSidebar() {
  const { state } = useSidebar()
  const location = useLocation()
  const isCollapsed = state === "collapsed"

  const navItems = [
    { title: "Dashboard", url: "/", icon: Home },
    { title: "Settings", url: "/settings", icon: Settings },
  ]

  // Convex integration
  const viewer = useQuery(api.users.viewer)
  const activeOrgId = viewer?.organizationId
  const activeOrg = useQuery(api.organizations.get, activeOrgId ? { id: activeOrgId } : "skip")
  const orgs = useQuery(api.organizations.list)
  const switchOrg = useMutation(api.users.switchOrganization)
  const createOrg = useMutation(api.organizations.create)
  const generateUploadUrl = useMutation(api.organizations.generateUploadUrl)

  // Switcher dialog popup state
  const [createOpen, setCreateOpen] = useState(false)
  const [newOrgName, setNewOrgName] = useState("")
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleSwitch = async (orgId: string) => {
    try {
      await switchOrg({ organizationId: orgId as any })
      toast.success("Switched organization successfully")
    } catch (err) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : "Failed to switch organization")
    }
  }

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setLogoFile(file)
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setLogoPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    } else {
      setLogoPreview(null)
    }
  }

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})
    if (!newOrgName.trim()) {
      setErrors({ name: "Organization name is required" })
      return
    }
    setCreating(true)
    try {
      let logoUrl = undefined
      if (logoFile) {
        const uploadUrl = await generateUploadUrl()
        const res = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": logoFile.type },
          body: logoFile,
        })
        if (!res.ok) throw new Error("Failed to upload logo")
        const { storageId } = await res.json()
        logoUrl = storageId
      }
      await createOrg({ name: newOrgName, logoUrl })
      toast.success(`Organization "${newOrgName}" created!`)
      setCreateOpen(false)
      setNewOrgName("")
      setLogoFile(null)
      setLogoPreview(null)
    } catch (err) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : "Failed to create organization")
    } finally {
      setCreating(false)
    }
  }

  const orgName = activeOrg?.name || "BMS Core"
  const initials = orgName.charAt(0).toUpperCase()

  return (
    <Sidebar collapsible="icon" className="border-r border-border/40 bg-sidebar/95 backdrop-blur-xs">
      {/* 1. Brand Logo Header / Organization Switcher Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger render={
          <button className={cn(
            "w-full flex h-16 items-center border-b border-border/30 transition-all duration-300 hover:bg-sidebar-accent/30 text-left outline-none cursor-pointer group/switcher focus-visible:ring-1 focus-visible:ring-ring shrink-0",
            isCollapsed ? "justify-center px-0" : "gap-3 px-6"
          )}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-primary to-primary/70 text-primary-foreground shadow-md shadow-primary/20 ring-1 ring-white/10 overflow-hidden transition-all duration-300 group-hover/switcher:rotate-6">
              {activeOrg?.logoUrl ? (
                <img src={activeOrg.logoUrl} className="size-full object-cover" alt={orgName} />
              ) : (
                <span className="font-heading text-lg font-bold tracking-wider">{initials}</span>
              )}
            </div>
            {!isCollapsed && (
              <>
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="font-heading text-sm font-bold tracking-tight text-foreground truncate">
                    {orgName}
                  </span>
                  <span className="text-[10px] text-muted-foreground/60 font-semibold uppercase tracking-wider mt-0.5">
                    Active Org
                  </span>
                </div>
                <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground/60 group-hover/switcher:text-foreground transition-colors ml-auto stroke-[1.5]" />
              </>
            )}
            
            {/* Custom Tooltip in Collapsed Mode */}
            {isCollapsed && (
              <div className="pointer-events-none absolute left-full ml-3 z-50 rounded-lg bg-popover px-2.5 py-1.5 text-xs font-semibold text-popover-foreground shadow-md ring-1 ring-border opacity-0 group-hover/switcher:opacity-100 transition-opacity duration-150 whitespace-nowrap">
                {orgName}
              </div>
            )}
          </button>
        } />
        
        <DropdownMenuContent align={isCollapsed ? "start" : "center"} side={isCollapsed ? "right" : "bottom"} className="w-56 rounded-2xl bg-popover/90 backdrop-blur-md border border-border/40 shadow-xl p-1.5 z-50">
          <DropdownMenuLabel className="px-3 py-2 text-xs font-bold text-muted-foreground/60 tracking-wider uppercase">
            Switch Organization
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="-mx-1.5 my-1.5 h-px bg-border/40" />
          <div className="max-h-60 overflow-y-auto space-y-0.5">
            {orgs === undefined ? (
              <div className="flex items-center justify-center p-4">
                <Loader2 className="size-5 animate-spin text-primary" />
              </div>
            ) : orgs.length === 0 ? (
              <div className="text-xs text-muted-foreground text-center p-3">
                No organizations found
              </div>
            ) : (
              orgs.map((org: any) => {
                const isActive = org._id === activeOrgId
                return (
                  <DropdownMenuItem
                    key={org._id}
                    onClick={() => handleSwitch(org._id)}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2 rounded-xl cursor-pointer transition-colors duration-150",
                      isActive ? "bg-primary/8 text-primary font-semibold" : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    )}
                  >
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-tr from-primary/10 to-primary/5 text-primary text-xs font-bold border border-primary/20 overflow-hidden">
                      {org.logoUrl ? (
                        <img src={org.logoUrl} className="size-full object-cover" alt={org.name} />
                      ) : (
                        org.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <span className="text-sm truncate flex-1">{org.name}</span>
                    {isActive && <Check className="size-4 shrink-0 text-primary stroke-[2]" />}
                  </DropdownMenuItem>
                )
              })
            )}
          </div>
          <DropdownMenuSeparator className="-mx-1.5 my-1.5 h-px bg-border/40" />
          <DropdownMenuItem
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer hover:bg-primary/5 text-primary focus:bg-primary/5 focus:text-primary transition-colors duration-150 text-xs font-bold uppercase tracking-wider"
          >
            <Plus className="size-4" />
            <span>Create Organization</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      
      {/* 2. Main Navigation Content */}
      <div className="flex-1 overflow-y-auto py-6">
        {/* Navigation Group Label */}
        {!isCollapsed && (
          <div className="px-6 text-[10px] font-bold tracking-wider text-muted-foreground/60 uppercase mb-4">
            Application
          </div>
        )}

        {/* Navigation Items List */}
        <div className={cn("flex flex-col gap-1.5", isCollapsed ? "items-center px-0" : "px-3")}>
          {navItems.map((item) => {
            const isActive = location.pathname === item.url
            return (
              <Link
                key={item.title}
                to={item.url as any}
                className={cn(
                  "relative flex items-center transition-colors duration-200 cursor-pointer rounded-xl group/item",
                  isCollapsed
                    ? "h-9 w-9 justify-center"
                    : "w-full gap-3 px-3 py-2.5 text-sm",
                  isActive
                    ? "bg-primary/8 text-primary font-semibold shadow-xs"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                {/* Active left border indicator for expanded view */}
                {isActive && !isCollapsed && (
                  <div className="absolute left-0 top-[25%] bottom-[25%] w-[3px] rounded-r-md bg-primary" />
                )}
                
                <item.icon className={cn(
                  "h-4 w-4 shrink-0 transition-colors duration-200",
                  isActive ? "text-primary" : "text-muted-foreground group-hover/item:text-foreground"
                )} />
                
                {!isCollapsed && (
                  <span>{item.title}</span>
                )}

                {/* Custom Tooltip in Collapsed Mode */}
                {isCollapsed && (
                  <div className="pointer-events-none absolute left-full ml-3 z-50 rounded-lg bg-popover px-2.5 py-1.5 text-xs font-semibold text-popover-foreground shadow-md ring-1 ring-border opacity-0 group-hover/item:opacity-100 transition-opacity duration-150 whitespace-nowrap">
                    {item.title}
                  </div>
                )}
              </Link>
            )
          })}
        </div>
      </div>
      
      {/* 3. Footer */}
      <div className={cn(
        "border-t border-border/30 bg-sidebar/40 transition-all duration-300 shrink-0",
        isCollapsed ? "flex items-center justify-center h-16 p-0" : "p-4 px-6"
      )}>
        {!isCollapsed ? (
          <div className="flex flex-col">
            <span className="text-[10px] font-semibold text-muted-foreground/50 tracking-wider uppercase">
              BMS Core
            </span>
            <span className="text-[9px] text-muted-foreground/40 font-medium mt-0.5">
              &copy; 2026 All rights reserved.
            </span>
          </div>
        ) : (
          <span className="text-[9px] text-muted-foreground/40 font-bold">
            v1.0
          </span>
        )}
      </div>

      {/* Create Org Popup Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6 bg-card/95 backdrop-blur-md border border-border/40 shadow-2xl">
          <DialogHeader className="gap-1.5">
            <DialogTitle className="text-xl font-bold flex items-center gap-2 bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground bg-clip-text">
              <Building2 className="size-5 text-primary" />
              <span>Create New Organization</span>
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Add a new workspace to manage team members and collaborative tasks.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateOrg} className="space-y-5 py-3">
            {/* Logo Upload Preview Container */}
            <div className="flex flex-col items-center justify-center gap-2.5">
              <Label className="text-xs font-semibold text-muted-foreground">Organization Logo (Optional)</Label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="group relative flex aspect-square w-28 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/60 hover:border-primary/50 bg-muted/15 transition-all duration-200 shadow-sm overflow-hidden"
              >
                {logoPreview ? (
                  <>
                    <img
                      src={logoPreview}
                      alt="Logo preview"
                      className="size-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setLogoFile(null)
                        setLogoPreview(null)
                        if (fileInputRef.current) fileInputRef.current.value = ""
                      }}
                      className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/95 transition-colors shadow-md"
                    >
                      <X className="size-3.5" />
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-muted-foreground/60 group-hover:text-primary transition-colors">
                    <Upload className="size-5 stroke-[1.5]" />
                    <span className="text-[10px] font-medium">Upload File</span>
                  </div>
                )}
              </div>
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                onChange={handleLogoChange}
                className="hidden"
              />
            </div>

            {/* Org Name Input */}
            <div className="space-y-2">
              <Label htmlFor="new-org-name" className="text-xs font-semibold">Organization Name</Label>
              <Input
                id="new-org-name"
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                placeholder="e.g. Acme Corporation"
                required
                className="h-10 px-3 rounded-xl bg-background border border-border/40 focus:ring-primary/20"
              />
              {errors.name && (
                <p className="text-xs font-medium text-destructive">{errors.name}</p>
              )}
            </div>

            {/* Footer buttons */}
            <DialogFooter className="pt-4 flex sm:justify-end gap-2 border-t border-border/30">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCreateOpen(false)}
                className="h-9 px-4 rounded-xl cursor-pointer hover:bg-muted/10"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={creating}
                className="h-9 px-4 rounded-xl cursor-pointer flex items-center gap-1.5 animate-in"
              >
                {creating ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Creating...</span>
                  </>
                ) : (
                  <span>Create Organization</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Sidebar>
  )
}
