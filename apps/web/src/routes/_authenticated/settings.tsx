import { createFileRoute } from "@tanstack/react-router"
import { useQuery, useMutation } from "convex/react"
import { api } from "../../../../../convex/_generated/api"
import { useState, useRef, useEffect } from "react"
import { cn } from "@workspace/ui/lib/utils"
import { toast } from "sonner"
import { handleFormError } from "../../lib/handle-error"
import {
  Building2,
  Users,
  CreditCard,
  Upload,
  X,
  Loader2,
  UserPlus,
  ShieldCheck,
  Sparkles,
  Lock,
  Check,
  Zap,
  Coins,
  Clock,
  ArrowRight
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@workspace/ui/components/card"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@workspace/ui/components/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/ui/components/table"
import { Avatar, AvatarFallback, AvatarImage } from "@workspace/ui/components/avatar"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select"
import { PlanLimitBanner } from "../../components/plan-limit-banner"
import { usePermission } from "../../hooks/use-permission"
import { Guard } from "../../components/guard"

export const Route = createFileRoute("/_authenticated/settings")({
  validateSearch: (search: Record<string, unknown>): { tab: string } => {
    return {
      tab: (search.tab as string) || "general",
    }
  },
  component: SettingsPage,
})

interface FormErrorTextProps {
  message: string
  onUpgradeClick?: () => void
  className?: string
}

export function FormErrorText({ message, onUpgradeClick, className }: FormErrorTextProps) {
  const triggerText = "Please upgrade your organization's subscription tier."
  if (message.includes(triggerText) && onUpgradeClick) {
    const parts = message.split(triggerText)
    return (
      <p className={cn("text-sm font-medium text-destructive", className)}>
        {parts[0]}
        <button
          type="button"
          onClick={onUpgradeClick}
          className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 underline font-semibold cursor-pointer transition-colors bg-transparent border-0 p-0 inline align-baseline"
        >
          {triggerText}
        </button>
        {parts[1]}
      </p>
    )
  }
  return <p className={cn("text-sm font-medium text-destructive", className)}>{message}</p>
}

function SettingsPage() {
  const viewer = useQuery(api.users.viewer)
  const { can } = usePermission()
  const orgId = viewer?.organizationId

  const org = useQuery(api.organizations.get, orgId ? { id: orgId } : "skip")
  const members = useQuery(api.users.listByOrganization, orgId ? { organizationId: orgId } : "skip")

  const updateOrg = useMutation(api.organizations.update)
  const generateUploadUrl = useMutation(api.organizations.generateUploadUrl)

  const createInvitation = useMutation(api.invitations.create)
  const revokeInvitation = useMutation(api.invitations.revoke)
  const resendInvitation = useMutation(api.invitations.resendInvite)
  const pendingInvitations = useQuery(api.invitations.listByOrganization, orgId ? { organizationId: orgId } : "skip")

  // Team Member mutations & states
  const removeMember = useMutation(api.users.removeMember)
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null)

  // Billing Queries & Mutations
  const billingDetails = useQuery(api.billing.functions.getDetails, orgId ? { organizationId: orgId } : "skip")
  const changePlan = useMutation(api.billing.functions.changePlan)
  const purchaseTokens = useMutation(api.billing.functions.purchaseTokens)

  // Billing UI State
  const [changingPlanId, setChangingPlanId] = useState<string | null>(null)
  const [selectedPack, setSelectedPack] = useState<any | null>(null)
  const [cardNumber, setCardNumber] = useState("")
  const [cardExpiry, setCardExpiry] = useState("")
  const [cardCvc, setCardCvc] = useState("")
  const [checkoutProcessing, setCheckoutProcessing] = useState(false)

  // Token Upgrade Multi-step Dialog State
  const [isTokenUpgradeOpen, setIsTokenUpgradeOpen] = useState(false)
  const [tokenUpgradeStep, setTokenUpgradeStep] = useState(1) // 1 = Select pack, 2 = Payment, 3 = Success

  // Tab State
  const { tab } = Route.useSearch()
  const navigate = Route.useNavigate()
  const activeTab = tab || "general"
  const setActiveTab = (newTab: string) => {
    navigate({ search: { tab: newTab } })
  }

  // General Settings Form State
  const [orgName, setOrgName] = useState("")
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [savingGeneral, setSavingGeneral] = useState(false)
  const [generalFieldErrors, setGeneralFieldErrors] = useState<Record<string, string>>({})
  const [generalFormError, setGeneralFormError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Invite Member Dialog State
  const [inviteOpen, setInviteOpen] = useState(false)
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<"admin" | "editor" | "viewer">("editor")
  const [inviting, setInviting] = useState(false)
  const [inviteFieldErrors, setInviteFieldErrors] = useState<Record<string, string>>({})
  const [inviteFormError, setInviteFormError] = useState<string | null>(null)

  // Action states for pending invitations
  const [resendingId, setResendingId] = useState<string | null>(null)
  const [revokingId, setRevokingId] = useState<string | null>(null)

  // Confirmation modals
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false)
  const [revokeConfirmData, setRevokeConfirmData] = useState<{ id: string; email: string } | null>(null)
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false)
  const [removeConfirmData, setRemoveConfirmData] = useState<{ id: string; name: string } | null>(null)

  // Reset invite form errors when dialog state changes
  useEffect(() => {
    if (!inviteOpen) {
      setEmail("")
      setRole("editor")
      setInviteFieldErrors({})
      setInviteFormError(null)
    }
  }, [inviteOpen])



  // Synchronize db organization state with form
  useEffect(() => {
    if (org) {
      setOrgName(org.name)
      setLogoFile(null) // Clear logo file when org changes
      if (org.logoUrl) {
        setLogoPreview(org.logoUrl)
      } else {
        setLogoPreview(null)
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }, [org])

  if (!viewer) return null

  // Handle Logo Upload/Selection
  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setLogoFile(file)
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setLogoPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  // Clear selected logo
  const clearLogo = () => {
    setLogoFile(null)
    setLogoPreview(org?.logoUrl || null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  // Save General settings
  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!orgId) return

    setGeneralFieldErrors({})
    setGeneralFormError(null)

    if (!orgName.trim()) {
      setGeneralFieldErrors({ orgName: "Organization name cannot be empty" })
      return
    }

    setSavingGeneral(true)
    try {
      let finalLogoUrl = org?.logoUrl // Default to current logo URL/storageId

      // If new file chosen, upload it first
      if (logoFile) {
        const postUrl = await generateUploadUrl()
        const result = await fetch(postUrl, {
          method: "POST",
          headers: { "Content-Type": logoFile.type },
          body: logoFile,
        })
        if (!result.ok) throw new Error("Failed to upload organization logo")
        const { storageId } = await result.json()
        finalLogoUrl = storageId
      }

      await updateOrg({
        id: orgId,
        name: orgName,
        logoUrl: finalLogoUrl || undefined,
      })

      toast.success("Organization settings updated successfully")
      setLogoFile(null) // clear selected file state
    } catch (err) {
      console.error(err)
      handleFormError({
        error: err,
        setFieldErrors: setGeneralFieldErrors,
        setFormError: setGeneralFormError,
      })
    } finally {
      setSavingGeneral(false)
    }
  }

  // Handle Invite Member Submission
  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!orgId) return

    setInviteFieldErrors({})
    setInviteFormError(null)

    const errors: Record<string, string> = {}
    if (!email.trim()) errors.email = "Email is required"
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Invalid email address"

    if (Object.keys(errors).length > 0) {
      setInviteFieldErrors(errors)
      return
    }

    setInviting(true)
    try {
      await createInvitation({
        organizationId: orgId,
        email,
        role,
      })
      toast.success(`Successfully sent invitation to ${email}`)
      setInviteOpen(false)
    } catch (err) {
      console.error(err)
      handleFormError({
        error: err,
        setFieldErrors: setInviteFieldErrors,
        setFormError: setInviteFormError,
      })
    } finally {
      setInviting(false)
    }
  }

  // Handle Resend Invitation
  const handleResendInvite = async (id: any, targetEmail: string) => {
    setResendingId(id)
    try {
      await resendInvitation({ invitationId: id })
      toast.success(`Resent invitation to ${targetEmail}`)
    } catch (err) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : "Failed to resend invitation")
    } finally {
      setResendingId(null)
    }
  }

  // Handle Revoke Invitation
  const handleRevokeInvite = async (id: any, targetEmail: string) => {
    setRevokeConfirmData({ id, email: targetEmail })
    setRevokeConfirmOpen(true)
  }

  const confirmRevokeInvite = async () => {
    if (!revokeConfirmData) return
    setRevokingId(revokeConfirmData.id)
    try {
      await revokeInvitation({ invitationId: revokeConfirmData.id })
      toast.success(`Revoked invitation for ${revokeConfirmData.email}`)
    } catch (err) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : "Failed to revoke invitation")
    } finally {
      setRevokingId(null)
      setRevokeConfirmOpen(false)
      setRevokeConfirmData(null)
    }
  }

  // Handle Remove Member
  const handleRemoveMember = async (userIdToRemove: any, targetName: string) => {
    setRemoveConfirmData({ id: userIdToRemove, name: targetName })
    setRemoveConfirmOpen(true)
  }

  const confirmRemoveMember = async () => {
    if (!removeConfirmData || !orgId) return
    setRemovingMemberId(removeConfirmData.id)
    try {
      await removeMember({ userIdToRemove: removeConfirmData.id, organizationId: orgId })
      toast.success(`Removed ${removeConfirmData.name} from the organization`)
    } catch (err) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : "Failed to remove member")
    } finally {
      setRemovingMemberId(null)
      setRemoveConfirmOpen(false)
      setRemoveConfirmData(null)
    }
  }

  const handleUpgradePlan = async (targetPlanId: string) => {
    if (!orgId) return
    setChangingPlanId(targetPlanId)
    try {
      const res = await changePlan({
        organizationId: orgId,
        planId: targetPlanId,
      })
      toast.success(res.message || `Successfully switched plan to ${targetPlanId}`)
    } catch (err) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : "Failed to switch plan")
    } finally {
      setChangingPlanId(null)
    }
  }



  return (
    <div className="flex flex-col gap-6 w-full max-w-5xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground bg-clip-text">
          Organization Settings
        </h1>
        <p className="text-muted-foreground text-sm md:text-base">
          Manage your organization details, team members, and billing info.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} orientation="vertical" className="flex flex-col md:flex-row gap-8 items-start w-full min-w-4xl">
        <TabsList className="min-w-[180px]">
          <TabsTrigger value="general">
            <Building2 className="size-4" />
            <span>General</span>
          </TabsTrigger>
          <TabsTrigger value="team">
            <Users className="size-4" />
            <span>Team</span>
          </TabsTrigger>
          <TabsTrigger value="billing">
            <CreditCard className="size-4" />
            <span>Billing</span>
          </TabsTrigger>
        </TabsList>

        <div className="flex-1 w-full">
          {/* -------------------- GENERAL SETTINGS -------------------- */}
          <TabsContent value="general">
            {org === undefined ? (
              <Card className="border-none shadow-none bg-transparent">
                <CardContent className="h-48 flex items-center justify-center">
                  <Loader2 className="size-8 animate-spin text-primary" />
                </CardContent>
              </Card>
            ) : (
              <form onSubmit={handleSaveGeneral} className="space-y-6">
                <Card className="shadow-md bg-card/60 backdrop-blur-md w-full">
                  <CardHeader>
                    <CardTitle className="text-lg">Organization Profile</CardTitle>
                    <CardDescription>
                      Update your organization name and upload a high-resolution logo.
                    </CardDescription>

                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Logo Upload Section */}
                    <div className="space-y-2 flex flex-col items-start">
                      <Label className="text-xs font-semibold">Organization Logo</Label>
                      <div
                        onClick={can("manage_org") ? () => fileInputRef.current?.click() : undefined}
                        className={cn(
                          "group relative flex aspect-square w-32 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/60 bg-muted/15 transition-all duration-200 shadow-sm overflow-hidden",
                          can("manage_org") ? "cursor-pointer hover:border-primary/50" : "cursor-not-allowed opacity-80"
                        )}
                      >
                        {logoPreview ? (
                          <>
                            <img
                              src={logoPreview}
                              alt="Preview"
                              className="h-full w-full object-cover"
                            />
                            {can("manage_org") && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  clearLogo()
                                }}
                                className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-white hover:bg-destructive/95 transition-colors shadow-md"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            )}
                          </>
                        ) : (
                          <div className={cn(
                            "flex flex-col items-center gap-1.5 text-muted-foreground/60 transition-colors",
                            can("manage_org") && "group-hover:text-primary"
                          )}>
                            <Upload className="h-6 w-6 stroke-[1.5]" />
                            <span className="text-xs font-medium">Upload File</span>
                          </div>
                        )}
                        {can("manage_org") && (
                          <input
                            id="logo"
                            type="file"
                            ref={fileInputRef}
                            className="hidden"
                            accept="image/*"
                            onChange={handleLogoChange}
                          />
                        )}
                      </div>
                    </div>

                    {/* Org Name Field */}
                    <div className="space-y-2 w-full">
                      <Label htmlFor="org-name" className="text-sm font-medium">Organization Name</Label>
                      <Input
                        id="org-name"
                        type="text"
                        placeholder="e.g. Acme Corp"
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        required
                        disabled={!can("manage_org")}
                        className="w-full h-10 px-3 rounded-xl"
                      />
                      {generalFieldErrors.orgName && (
                        <p className="text-sm font-medium text-destructive">{generalFieldErrors.orgName}</p>
                      )}
                    </div>
                  </CardContent>
                  <Guard permission="manage_org">
                    <CardFooter className="border-t px-6 py-4 flex flex-col items-end gap-2 bg-muted/10 rounded-b-2xl w-full">
                      {generalFormError && (
                        <FormErrorText
                          message={generalFormError}
                          onUpgradeClick={() => {
                            setActiveTab("billing")
                            setTimeout(() => {
                              document.getElementById("plans-comparison-grid")?.scrollIntoView({ behavior: "smooth" })
                            }, 100)
                          }}
                          className="w-full text-right mb-2"
                        />
                      )}
                      <Button
                        type="submit"
                        disabled={savingGeneral}
                        className="h-10 px-6 rounded-xl flex items-center gap-1.5 font-medium"
                      >
                        {savingGeneral ? (
                          <>
                            <Loader2 className="size-4 animate-spin" />
                            <span>Saving...</span>
                          </>
                        ) : (
                          <span>Save Changes</span>
                        )}
                      </Button>
                    </CardFooter>
                  </Guard>
                </Card>
              </form>
            )}
          </TabsContent>

          {/* -------------------- TEAM MEMBERS SETTINGS -------------------- */}
          <TabsContent value="team" className="space-y-6">
            <Guard permission="manage_members">
              {billingDetails && billingDetails.stats.totalSeatsUsed >= billingDetails.planConfig.features.maxUsers && (
                <PlanLimitBanner
                  title="Team Member Seat Limit Reached"
                  description={`You have reached the maximum seat capacity of ${billingDetails.planConfig.features.maxUsers} users permitted on the ${billingDetails.planConfig.name}. To invite more team members, please upgrade your organization plan.`}
                />
              )}
            </Guard>
            <Card className="shadow-md bg-card/60 backdrop-blur-md pt-6 pb-0">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="text-lg">Team Directory</CardTitle>
                  <CardDescription>
                    View and manage the people who have access to this organization.
                  </CardDescription>
                </div>

                {/* Dialog for inviting a new member */}
                <Guard permission="manage_invitations">
                  <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
                    <DialogTrigger render={<Button size="sm" className="h-9 px-4 rounded-xl flex items-center gap-1.5 font-medium" />}>
                      <UserPlus className="size-4" />
                      <span>Invite Member</span>
                    </DialogTrigger>
                    <DialogContent className="max-w-md rounded-3xl p-6 bg-card/95 backdrop-blur-md shadow-2xl">
                      <DialogHeader className="gap-1.5">
                        <DialogTitle className="text-xl font-bold flex items-center gap-2 bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground bg-clip-text">
                          <UserPlus className="size-5 text-primary" />
                          <span>Invite a New Member</span>
                        </DialogTitle>
                        <DialogDescription className="text-sm text-muted-foreground">
                          Send an invitation by email to grant access to this organization.
                        </DialogDescription>
                      </DialogHeader>

                      <form onSubmit={handleInviteSubmit} className="space-y-4 py-3">
                        <div className="space-y-2">
                          <Label htmlFor="email" className="text-xs font-semibold">Email Address</Label>
                          <Input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="jane.doe@example.com"
                            required
                          />
                          {inviteFieldErrors.email && (
                            <p className="text-xs font-medium text-destructive">{inviteFieldErrors.email}</p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="role" className="text-xs font-semibold">Role</Label>
                          <Select value={role} onValueChange={(val: any) => setRole(val)}>
                            <SelectTrigger id="role" className="w-full">
                              <SelectValue placeholder="Select a role" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="viewer">Viewer</SelectItem>
                              <SelectItem value="editor">Editor</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {inviteFormError && (
                          <FormErrorText
                            message={inviteFormError}
                            onUpgradeClick={() => {
                              setInviteOpen(false)
                              setActiveTab("billing")
                              setTimeout(() => {
                                document.getElementById("plans-comparison-grid")?.scrollIntoView({ behavior: "smooth" })
                              }, 100)
                            }}
                          />
                        )}

                        <DialogFooter className="pt-4 flex sm:justify-end gap-2 border-t border-border/30">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setInviteOpen(false)}
                            className="h-9 px-4 rounded-xl cursor-pointer hover:bg-muted/10"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="submit"
                            size="sm"
                            disabled={inviting}
                            className="h-9 px-4 rounded-xl cursor-pointer flex items-center gap-1.5"
                          >
                            {inviting ? (
                              <>
                                <Loader2 className="size-4 animate-spin" />
                                <span>Inviting...</span>
                              </>
                            ) : (
                              <span>Send Invitation</span>
                            )}
                          </Button>
                        </DialogFooter>
                      </form>
                    </DialogContent>
                  </Dialog>
                </Guard>
              </CardHeader>
              <CardContent className="p-0">
                {members === undefined ? (
                  <div className="h-48 flex items-center justify-center">
                    <Loader2 className="size-8 animate-spin text-primary" />
                  </div>
                ) : members.length === 0 ? (
                  <div className="h-48 flex flex-col items-center justify-center text-muted-foreground gap-2 p-6">
                    <Users className="size-8 stroke-[1.5]" />
                    <p className="text-sm font-medium">No team members found.</p>
                  </div>
                ) : (
                  <div className="overflow-hidden border-t">
                    <Table>
                      <TableHeader className="bg-muted/10">
                        <TableRow>
                          <TableHead className="w-[280px]">Member</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead className="w-[180px]">Joined Date</TableHead>
                          {can("manage_members") && (
                            <TableHead className="w-[120px] text-right">Actions</TableHead>
                          )}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {members.map((member) => {
                          const fullName = `${member.firstName} ${member.lastName}`
                          const initials = `${member.firstName?.[0] || ""}${member.lastName?.[0] || ""}`.toUpperCase()
                          const isSelf = member._id === viewer._id
                          const joinedDate = new Date(member._creationTime).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })

                          return (
                            <TableRow key={member._id} className="hover:bg-muted/10 transition-colors">
                              <TableCell className="font-medium flex items-center gap-3">
                                <Avatar size="sm">
                                  <AvatarImage src={member.image || undefined} />
                                  <AvatarFallback className="font-semibold text-xs bg-primary/10 text-primary">
                                    {initials}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex flex-col">
                                  <span className="text-sm font-semibold flex items-center gap-1.5 flex-wrap">
                                    {fullName}
                                    <span className={cn(
                                      "text-[10px] tracking-wider px-1.5 py-0.5 border font-bold rounded-full uppercase flex items-center gap-1 shrink-0 scale-90",
                                      member.role === "owner" ? "bg-amber-500/10 text-amber-500 border-amber-500/20" :
                                        member.role === "admin" ? "bg-blue-500/10 text-blue-500 border-blue-500/20" :
                                          member.role === "editor" ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" :
                                            "bg-muted/10 text-muted-foreground border-muted-foreground/20"
                                    )}>
                                      <ShieldCheck className={cn(
                                        "size-3",
                                        member.role === "owner" && "animate-pulse"
                                      )} />
                                      <span>{member.role}</span>
                                    </span>
                                    {isSelf && (
                                      <span className="text-[10px] font-medium text-muted-foreground shrink-0">
                                        (You)
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-muted-foreground text-sm">
                                {member.email}
                              </TableCell>
                              <TableCell className="text-muted-foreground text-sm">
                                {joinedDate}
                              </TableCell>
                              {can("manage_members") && (
                                <TableCell className="text-right">
                                  {!isSelf && member.role !== "owner" ? (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      disabled={removingMemberId === member._id}
                                      onClick={() => handleRemoveMember(member._id, fullName)}
                                      className="h-8 px-2.5 rounded-lg text-xs font-semibold cursor-pointer hover:bg-destructive/10 text-destructive"
                                    >
                                      {removingMemberId === member._id ? "Removing..." : "Remove"}
                                    </Button>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">-</span>
                                  )}
                                </TableCell>
                              )}
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Pending Invitations Card */}
            {(pendingInvitations === undefined || pendingInvitations.length > 0) && (
              <Guard permission="manage_invitations">
                <Card className="shadow-md bg-card/60 backdrop-blur-md mt-6 pb-0">
                  <CardHeader>
                    <div className="space-y-1">
                      <CardTitle className="text-lg">
                        Pending Invitations
                      </CardTitle>
                      <CardDescription>
                        Invitations that have been sent but are not yet accepted by the invitees.
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    {pendingInvitations === undefined ? (
                      <div className="h-24 flex items-center justify-center">
                        <Loader2 className="size-6 animate-spin text-primary" />
                      </div>
                    ) : pendingInvitations.length === 0 ? (
                      <div className="p-6 text-center text-sm text-muted-foreground">
                        No pending invitations.
                      </div>
                    ) : (
                      <div className="overflow-hidden border-t">
                        <Table>
                          <TableHeader className="bg-muted/10">
                            <TableRow>
                              <TableHead>Email Address</TableHead>
                              <TableHead className="w-[120px]">Role</TableHead>
                              <TableHead className="w-[120px]">Status</TableHead>
                              <TableHead className="w-[180px]">Expires</TableHead>
                              <TableHead className="w-[180px] text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {pendingInvitations.map((inv) => {
                              const expiresDate = new Date(inv.expiresAt).toLocaleDateString("en-US", {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              })
                              const isExpired = inv.status === "expired"

                              return (
                                <TableRow key={inv._id} className="hover:bg-muted/10 transition-colors">
                                  <TableCell className="font-semibold text-sm">
                                    {inv.email}
                                  </TableCell>
                                  <TableCell className="capitalize text-sm text-muted-foreground">
                                    {inv.role}
                                  </TableCell>
                                  <TableCell>
                                    <span className={cn(
                                      "px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider border",
                                      isExpired
                                        ? "bg-destructive/5 text-destructive border-destructive/20"
                                        : "bg-amber-500/5 text-amber-500 border-amber-500/20"
                                    )}>
                                      {inv.status}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-sm text-muted-foreground">
                                    {expiresDate}
                                  </TableCell>
                                  <TableCell className="text-right space-x-1.5">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      disabled={resendingId === inv._id || revokingId === inv._id}
                                      onClick={() => handleResendInvite(inv._id, inv.email)}
                                      className="h-8 px-2.5 rounded-lg text-xs font-semibold cursor-pointer hover:bg-muted/10 text-muted-foreground hover:text-foreground"
                                    >
                                      {resendingId === inv._id ? "Resending..." : "Resend"}
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      disabled={resendingId === inv._id || revokingId === inv._id}
                                      onClick={() => handleRevokeInvite(inv._id, inv.email)}
                                      className="h-8 px-2.5 rounded-lg text-xs font-semibold cursor-pointer hover:bg-destructive/10 text-destructive"
                                    >
                                      {revokingId === inv._id ? "Revoking..." : "Revoke"}
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              )
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </Guard>
            )}
          </TabsContent>

          {/* -------------------- BILLING SETTINGS -------------------- */}
          <TabsContent value="billing" className="space-y-6">
            {billingDetails === undefined ? (
              <Card className="bg-card/60 backdrop-blur-md shadow-md border border-border/40">
                <CardContent className="h-96 flex flex-col items-center justify-center gap-3">
                  <Loader2 className="size-8 animate-spin text-primary" />
                  <p className="text-muted-foreground text-sm font-medium">Loading subscription details...</p>
                </CardContent>
              </Card>
            ) : !billingDetails ? (
              <Card className="bg-card/60 backdrop-blur-md shadow-md border border-border/40">
                <CardContent className="h-64 flex flex-col items-center justify-center text-center gap-2">
                  <Lock className="size-8 text-muted-foreground" />
                  <p className="text-foreground font-semibold">Billing Not Configured</p>
                  <p className="text-muted-foreground text-sm max-w-xs">
                    Please switch to or create an organization to access subscription settings.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                <Guard permission="manage_billing">
                  {billingDetails.billingRecord.tokenBalance <= 0 && (
                    <PlanLimitBanner
                      title="AI Credit Tokens Pool Depleted"
                      description="Your organization has used up all available AI credit tokens. Upgrade your workspace plan or purchase a one-time token booster add-on bundle to resume using AI features."
                    />
                  )}
                </Guard>
                {/* 1. Plan Overview & Progress Metrics */}
                <Card className="bg-card/60 backdrop-blur-md shadow-md pb-6 gap-0">
                  <CardHeader className="border-b border-border/20 bg-muted/5 pb-0">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="space-y-1">
                        <CardTitle className="text-lg">
                          Subscription Overview
                        </CardTitle>
                        <CardDescription>
                          Review your current organization tier, billing cycle renewal, and workspace capacity metrics.
                        </CardDescription>
                      </div>

                    </div>
                  </CardHeader>

                  <CardContent className="space-y-6 pt-6">
                    {/* Tier Card Detail with Rich Gradient Background inside */}
                    <div className="relative overflow-hidden p-5 border border-indigo-500/10 rounded-2xl bg-gradient-to-br from-primary/[2] via-indigo-500/[2] to-muted/5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                      {/* Rich background gradient glow element */}
                      <div className="absolute top-0 right-0 w-[200px] h-[200px] bg-primary/5 rounded-full blur-3xl pointer-events-none -mr-12 -mt-12" />

                      <div className="space-y-1 relative z-10">
                        <div className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Workspace Plan</div>
                        <div className="text-2xl font-extrabold flex items-center gap-2 text-foreground">
                          <span>{billingDetails.planConfig.name}</span>
                          <span className="text-xs font-medium border border-border/40 px-2.5 py-0.5 rounded-full bg-background/50">
                            ${billingDetails.planConfig.priceMonthly}/mo
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Clock className="size-3.5" />
                          <span>
                            Next billing cycle resets on{" "}
                            <strong className="font-semibold text-foreground/80">
                              {new Date(billingDetails.billingRecord.currentPeriodEnd).toLocaleDateString("en-US", {
                                year: "numeric",
                                month: "long",
                                day: "numeric",
                              })}
                            </strong>
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 relative z-10">
                        <Guard permission="manage_billing">
                          <Button
                            onClick={() => {
                              setTokenUpgradeStep(1)
                              setSelectedPack(null)
                              setIsTokenUpgradeOpen(true)
                            }}
                            variant="outline"
                            size="sm"
                            className="h-9 px-4 rounded-xl flex items-center gap-1.5 text-xs font-bold border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500 hover:text-white transition-all cursor-pointer"
                          >
                            <Coins className="size-3.5" />
                            <span>Add Tokens</span>
                          </Button>
                        </Guard>

                        <Guard permission="manage_billing">
                          {billingDetails.billingRecord.planId === "free" && (
                            <Button
                              onClick={() => {
                                const el = document.getElementById("plans-comparison-grid")
                                el?.scrollIntoView({ behavior: "smooth" })
                              }}
                              size="sm"
                              className="h-9 px-4 rounded-xl flex items-center gap-1 text-xs font-semibold hover:shadow-lg transition-all"
                            >
                              <Sparkles className="size-3.5" />
                              <span>Upgrade Workspace</span>
                            </Button>
                          )}
                        </Guard>
                      </div>
                    </div>

                    {/* Progress bars indicators */}
                    <div className="grid gap-6 sm:grid-cols-2">
                      {/* Active Seats Used progress */}
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-xs font-semibold">
                          <span className="text-muted-foreground">Team Capacity (Seats)</span>
                          <span className="text-foreground">
                            {billingDetails.stats.totalSeatsUsed} of{" "}
                            {billingDetails.planConfig.features.maxUsers === 9999 ? "∞" : billingDetails.planConfig.features.maxUsers}
                          </span>
                        </div>
                        <div className="w-full bg-muted/40 rounded-full h-2.5 overflow-hidden border border-border/20">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-700 ease-out-expo bg-primary",
                              (billingDetails.stats.totalSeatsUsed / billingDetails.planConfig.features.maxUsers) >= 0.9 && "bg-amber-500",
                              (billingDetails.stats.totalSeatsUsed / billingDetails.planConfig.features.maxUsers) >= 1 && "bg-destructive"
                            )}
                            style={{
                              width: `${Math.min(
                                100,
                                (billingDetails.stats.totalSeatsUsed / billingDetails.planConfig.features.maxUsers) * 100
                              )}%`,
                            }}
                          />
                        </div>
                        <p className="text-[10px] text-muted-foreground leading-normal">
                          Includes active organization members and pending user email invitations.
                        </p>
                      </div>

                      {/* AI Tokens balance progress */}
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-xs font-semibold">
                          <span className="text-muted-foreground flex items-center gap-1">
                            <Zap className="size-3 text-primary animate-pulse" />
                            <span>AI Credit Tokens Pool</span>
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-foreground font-mono">
                              {billingDetails.billingRecord.tokenBalance.toLocaleString()} /{" "}
                              {billingDetails.planConfig.includedTokens.toLocaleString()}
                            </span>
                          </div>
                        </div>
                        <div className="w-full bg-muted/40 rounded-full h-2.5 overflow-hidden border border-border/20">
                          <div
                            className="bg-gradient-to-r from-primary to-indigo-500 h-full rounded-full transition-all duration-700 ease-out-expo"
                            style={{
                              width: `${Math.min(
                                100,
                                (billingDetails.billingRecord.tokenBalance / billingDetails.planConfig.includedTokens) * 100
                              )}%`,
                            }}
                          />
                        </div>
                        <div className="flex justify-between items-center text-[10px] text-muted-foreground leading-normal">
                          <span>Pool increments with purchases.</span>
                          <span>
                            Cumulative Used:{" "}
                            <strong className="text-foreground/80 font-mono font-medium">
                              {billingDetails.billingRecord.tokensUsed.toLocaleString()}
                            </strong>
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* 2. Tier Selection Grid */}
                <Guard permission="manage_billing">
                  <div id="plans-comparison-grid" className="space-y-3 pt-4">
                    <div className="space-y-1">
                      <h3 className="text-xl font-bold tracking-tight text-foreground">Available Workspace Tiers</h3>
                      <p className="text-xs text-muted-foreground">
                        Upgrade to unlock additional seats, advanced analytics dashboards, custom service SLAs, and large AI credit allocations.
                      </p>
                    </div>

                    <div className="grid gap-6 md:grid-cols-3">
                      {Object.values(billingDetails.availablePlans).map((availablePlan) => {
                        const isActive = billingDetails.billingRecord.planId === availablePlan.id
                        const isChanging = changingPlanId === availablePlan.id

                        return (
                          <Card
                            key={availablePlan.id}
                            className={cn(
                              "relative overflow-hidden bg-card/40 backdrop-blur-md transition-all duration-300 flex flex-col justify-between hover:shadow-xl hover:translate-y-[-2px] pb-0",
                              isActive && "shadow-md ring-1 ring-primary/20 bg-primary/[0.01]",
                              availablePlan.id === "pro" && !isActive && ""
                            )}
                          >
                            {availablePlan.id === "pro" && (
                              <div className="absolute top-0 right-0">
                                <span className="text-[9px] font-extrabold uppercase tracking-wider text-white bg-indigo-500 border-l border-b border-indigo-600 rounded-bl-xl px-3 py-1 shadow-sm">
                                  Recommended
                                </span>
                              </div>
                            )}

                            <CardHeader className="pb-4">
                              <CardTitle className="text-base font-bold flex items-center gap-1.5">
                                <span>{availablePlan.name}</span>
                              </CardTitle>
                              <div className="mt-2 flex items-baseline gap-1">
                                <span className="text-3xl font-extrabold text-foreground">${availablePlan.priceMonthly}</span>
                                <span className="text-xs text-muted-foreground font-semibold">/ month</span>
                              </div>
                            </CardHeader>

                            <CardContent className="space-y-4 flex-1">
                              <div className="border-t border-border/20 pt-4 space-y-2.5">
                                <div className="flex items-start gap-2 text-xs">
                                  <Check className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                                  <span className="text-muted-foreground">
                                    Up to{" "}
                                    <strong className="font-semibold text-foreground/80">
                                      {availablePlan.features.maxUsers === 9999 ? "Unlimited" : availablePlan.features.maxUsers}
                                    </strong>{" "}
                                    Seats Capacity
                                  </span>
                                </div>
                                <div className="flex items-start gap-2 text-xs">
                                  <Check className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                                  <span className="text-muted-foreground">
                                    <strong className="font-semibold text-foreground/80">
                                      {availablePlan.includedTokens.toLocaleString()}
                                    </strong>{" "}
                                    Monthly AI Tokens Included
                                  </span>
                                </div>
                                <div className="flex items-start gap-2 text-xs">
                                  {availablePlan.features.hasAdvancedAnalytics ? (
                                    <Check className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                                  ) : (
                                    <Lock className="size-3.5 text-muted-foreground/60 shrink-0 mt-0.5" />
                                  )}
                                  <span className={cn("text-muted-foreground", !availablePlan.features.hasAdvancedAnalytics && "text-muted-foreground/60 line-through")}>
                                    Advanced Analytics Dashboards
                                  </span>
                                </div>
                                <div className="flex items-start gap-2 text-xs">
                                  {availablePlan.features.hasCustomSLA ? (
                                    <Check className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                                  ) : (
                                    <Lock className="size-3.5 text-muted-foreground/60 shrink-0 mt-0.5" />
                                  )}
                                  <span className={cn("text-muted-foreground", !availablePlan.features.hasCustomSLA && "text-muted-foreground/60 line-through")}>
                                    Custom SLA & Priority Channels
                                  </span>
                                </div>
                              </div>
                            </CardContent>

                            <CardFooter className="pt-2 pb-6 px-6">
                              <Button
                                onClick={() => handleUpgradePlan(availablePlan.id)}
                                disabled={isActive || isChanging}
                                variant={isActive ? "outline" : availablePlan.id === "pro" ? "default" : "secondary"}
                                className={cn(
                                  "w-full h-9 rounded-xl flex items-center justify-center gap-1.5 font-semibold text-xs transition-all",
                                  isActive && "border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 font-bold hover:bg-emerald-500/10 hover:text-emerald-700"
                                )}
                              >
                                {isChanging ? (
                                  <>
                                    <Loader2 className="size-3.5 animate-spin" />
                                    <span>Upgrading...</span>
                                  </>
                                ) : isActive ? (
                                  <>
                                    <Check className="size-3.5" />
                                    <span>Active Tier</span>
                                  </>
                                ) : (
                                  <span>Switch to {availablePlan.name}</span>
                                )}
                              </Button>
                            </CardFooter>
                          </Card>
                        )
                      })}
                    </div>
                  </div>
                </Guard>

                {/* Multi-step token upgrade modal */}
                <Dialog
                  open={isTokenUpgradeOpen}
                  onOpenChange={(open) => {
                    setIsTokenUpgradeOpen(open)
                    if (!open) {
                      setTokenUpgradeStep(1)
                      setSelectedPack(null)
                      setCardNumber("")
                      setCardExpiry("")
                      setCardCvc("")
                    }
                  }}
                >
                  <DialogContent className="max-w-md rounded-3xl p-6 bg-card/95 backdrop-blur-md shadow-2xl border border-border/40">
                    <DialogHeader className="gap-1">
                      <DialogTitle className="text-xl font-bold bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground bg-clip-text">
                        {tokenUpgradeStep === 1 && "Select Token Bundle"}
                        {tokenUpgradeStep === 2 && "Payment Details"}
                        {tokenUpgradeStep === 3 && "Success!"}
                      </DialogTitle>
                      <DialogDescription className="text-xs text-muted-foreground leading-normal">
                        {tokenUpgradeStep === 1 && "Choose one of our premium booster packs to increase your AI token pool instantly."}
                        {tokenUpgradeStep === 2 && "Complete the payment form to finalize your purchase securely."}
                        {tokenUpgradeStep === 3 && "Your tokens have been successfully added to your account."}
                      </DialogDescription>
                    </DialogHeader>

                    {/* Step 1: Select Package */}
                    {tokenUpgradeStep === 1 && (
                      <div className="space-y-4 py-3">
                        <div className="grid gap-3">
                          {billingDetails.tokenPackages.map((pack) => (
                            <div
                              key={pack.id}
                              onClick={() => setSelectedPack(pack)}
                              className={cn(
                                "relative flex items-center justify-between p-4 rounded-xl border border-border/40 bg-card/40 cursor-pointer hover:bg-muted/50",
                                selectedPack?.id === pack.id ? "border-primary bg-primary/5 ring-1 ring-primary/30" : ""
                              )}
                            >
                              {pack.badge && (
                                <span className="absolute -top-2.5 right-4 text-[8px] font-bold uppercase tracking-wider text-primary-foreground bg-primary px-2 py-0.5 rounded-full">
                                  {pack.badge}
                                </span>
                              )}
                              <div>
                                <p className="font-semibold text-foreground">
                                  {pack.tokens.toLocaleString()} Credits
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-semibold text-foreground">
                                  ${pack.price}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>

                        <DialogFooter className="pt-4 flex sm:justify-end gap-2 border-t border-border/20 mt-4">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setIsTokenUpgradeOpen(false)}
                            className="h-9 px-4 rounded-xl cursor-pointer hover:bg-muted/10"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={!selectedPack}
                            onClick={() => setTokenUpgradeStep(2)}
                            className="h-9 px-4 rounded-xl cursor-pointer font-bold flex items-center gap-1"
                          >
                            <span>Next Step</span>
                            <ArrowRight className="size-3.5" />
                          </Button>
                        </DialogFooter>
                      </div>
                    )}

                    {/* Step 2: Payment Form */}
                    {tokenUpgradeStep === 2 && selectedPack && (
                      <div className="space-y-4 py-3">
                        <div className="p-4 border border-border/30 rounded-2xl bg-muted/20 flex justify-between items-center text-sm shadow-inner">
                          <div>
                            <p className="font-semibold text-foreground text-sm">{selectedPack.name}</p>
                            <p className="text-xs text-indigo-500 font-bold">
                              +{selectedPack.tokens.toLocaleString()} AI credit tokens
                            </p>
                          </div>
                          <p className="text-2xl font-black text-primary">${selectedPack.price}</p>
                        </div>

                        <div className="space-y-3 text-left">
                          <div className="space-y-1.5">
                            <Label htmlFor="modalCardNumber" className="text-xs font-semibold text-muted-foreground">Card Number</Label>
                            <Input
                              id="modalCardNumber"
                              placeholder="4000 1234 5678 9010"
                              value={cardNumber}
                              onChange={(e) => setCardNumber(e.target.value)}
                              required
                              className="h-10 px-3 rounded-xl bg-background border border-border/40 focus:ring-primary/20"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <Label htmlFor="modalCardExpiry" className="text-xs font-semibold text-muted-foreground">Expires</Label>
                              <Input
                                id="modalCardExpiry"
                                placeholder="MM/YY"
                                value={cardExpiry}
                                onChange={(e) => setCardExpiry(e.target.value)}
                                required
                                className="h-10 px-3 rounded-xl bg-background border border-border/40 focus:ring-primary/20"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="modalCardCvc" className="text-xs font-semibold text-muted-foreground">CVC</Label>
                              <Input
                                id="modalCardCvc"
                                placeholder="123"
                                value={cardCvc}
                                onChange={(e) => setCardCvc(e.target.value)}
                                required
                                className="h-10 px-3 rounded-xl bg-background border border-border/40 focus:ring-primary/20"
                              />
                            </div>
                          </div>
                        </div>

                        <DialogFooter className="pt-4 flex sm:justify-end gap-2 border-t border-border/30">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={checkoutProcessing}
                            onClick={() => setTokenUpgradeStep(1)}
                            className="h-9 px-4 rounded-xl cursor-pointer hover:bg-muted/10"
                          >
                            Back
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={async () => {
                              if (!orgId || !selectedPack) return
                              setCheckoutProcessing(true)
                              try {
                                await new Promise((resolve) => setTimeout(resolve, 1200))
                                const res = await purchaseTokens({
                                  organizationId: orgId,
                                  packageId: selectedPack.id,
                                })
                                if (res.success) {
                                  setTokenUpgradeStep(3)
                                  toast.success(`Successfully added ${selectedPack.tokens.toLocaleString()} AI Credits!`)
                                }
                              } catch (err) {
                                console.error(err)
                                toast.error(err instanceof Error ? err.message : "Payment processing failed")
                              } finally {
                                setCheckoutProcessing(false)
                              }
                            }}
                            disabled={checkoutProcessing || !cardNumber || !cardExpiry || !cardCvc}
                            className="h-9 px-4 rounded-xl cursor-pointer flex items-center gap-1.5 font-bold"
                          >
                            {checkoutProcessing ? (
                              <>
                                <Loader2 className="size-4 animate-spin" />
                                <span>Processing...</span>
                              </>
                            ) : (
                              <>
                                <Zap className="size-4" />
                                <span>Pay ${selectedPack.price}</span>
                              </>
                            )}
                          </Button>
                        </DialogFooter>
                      </div>
                    )}

                    {/* Step 3: Success Screen */}
                    {tokenUpgradeStep === 3 && selectedPack && (
                      <div className="space-y-6 py-4 text-center">
                        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          <Check className="size-7 stroke-[2.5]" />
                        </div>
                        <div className="space-y-2">
                          <h4 className="text-lg font-bold text-foreground">Purchase Confirmed!</h4>
                          <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                            A total of <strong className="text-foreground">+{selectedPack.tokens.toLocaleString()} AI credit tokens</strong> have been added to your pool. Your new balance will reflect in the dashboard immediately.
                          </p>
                        </div>

                        <DialogFooter className="pt-4 flex sm:justify-center border-t border-border/20">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setIsTokenUpgradeOpen(false)
                            }}
                            className="h-9 px-6 rounded-xl cursor-pointer font-bold w-full sm:w-auto"
                          >
                            <span>Dismiss</span>
                          </Button>
                        </DialogFooter>
                      </div>
                    )}
                  </DialogContent>
                </Dialog>
              </div>
            )}
          </TabsContent>


        </div>
      </Tabs>

      {/* Revoke Invitation Confirmation Modal */}
      <Dialog open={revokeConfirmOpen} onOpenChange={setRevokeConfirmOpen}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>Revoke Invitation</DialogTitle>
            <DialogDescription>
              Are you sure you want to revoke the invitation for <span className="font-semibold text-foreground">{revokeConfirmData?.email}</span>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRevokeConfirmOpen(false)}
              className="rounded-lg"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmRevokeInvite}
              disabled={revokingId !== null}
              className="rounded-lg"
            >
              {revokingId ? "Revoking..." : "Revoke"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Member Confirmation Modal */}
      <Dialog open={removeConfirmOpen} onOpenChange={setRemoveConfirmOpen}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>Remove Team Member</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove <span className="font-semibold text-foreground">{removeConfirmData?.name}</span> from the organization?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRemoveConfirmOpen(false)}
              className="rounded-lg"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmRemoveMember}
              disabled={removingMemberId !== null}
              className="rounded-lg"
            >
              {removingMemberId ? "Removing..." : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
