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
  Sliders,
  Upload,
  X,
  Loader2,
  UserPlus,
  Trash2,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Lock,
  Mail
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@workspace/ui/components/card"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@workspace/ui/components/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/ui/components/table"
import { Avatar, AvatarFallback, AvatarImage } from "@workspace/ui/components/avatar"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog"

export const Route = createFileRoute("/_authenticated/settings")({
  component: SettingsPage,
})

function SettingsPage() {
  const viewer = useQuery(api.users.viewer)
  const orgId = viewer?.organizationId

  const org = useQuery(api.organizations.get, orgId ? { id: orgId } : "skip")
  const members = useQuery(api.users.listByOrganization, orgId ? { organizationId: orgId } : "skip")

  const updateOrg = useMutation(api.organizations.update)
  const generateUploadUrl = useMutation(api.organizations.generateUploadUrl)

  const removeTeamMember = useMutation(api.users.removeMember)
  const createInvitation = useMutation(api.invitations.create)
  const revokeInvitation = useMutation(api.invitations.revoke)
  const resendInvitation = useMutation(api.invitations.resendInvite)
  const pendingInvitations = useQuery(api.invitations.listByOrganization, orgId ? { organizationId: orgId } : "skip")

  // Tab State
  const [activeTab, setActiveTab] = useState("general")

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

  // Reset invite form errors when dialog state changes
  useEffect(() => {
    if (!inviteOpen) {
      setEmail("")
      setRole("editor")
      setInviteFieldErrors({})
      setInviteFormError(null)
    }
  }, [inviteOpen])

  // Loading member removal state per user
  const [removingUserId, setRemovingUserId] = useState<string | null>(null)

  // Synchronize db organization state with form
  useEffect(() => {
    if (org) {
      setOrgName(org.name)
      if (org.logoUrl) {
        setLogoPreview(org.logoUrl)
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
    if (!confirm(`Are you sure you want to revoke the invitation for ${targetEmail}?`)) return
    setRevokingId(id)
    try {
      await revokeInvitation({ invitationId: id })
      toast.success(`Revoked invitation for ${targetEmail}`)
    } catch (err) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : "Failed to revoke invitation")
    } finally {
      setRevokingId(null)
    }
  }

  // Handle Remove Member
  const handleRemoveMember = async (targetUserId: string, targetName: string) => {
    if (!orgId) return

    if (confirm(`Are you sure you want to remove ${targetName} from the organization?`)) {
      setRemovingUserId(targetUserId)
      try {
        await removeTeamMember({
          userIdToRemove: targetUserId as any,
          organizationId: orgId,
        })
        toast.success(`Removed ${targetName} from the organization`)
      } catch (err) {
        console.error(err)
        toast.error(err instanceof Error ? err.message : "Failed to remove member")
      } finally {
        setRemovingUserId(null)
      }
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground bg-clip-text">
          Organization Settings
        </h1>
        <p className="text-muted-foreground text-sm md:text-base">
          Manage your organization details, team members, and billing info.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} orientation="vertical" className="flex flex-col md:flex-row gap-8 items-start w-full">
        <TabsList>
          <TabsTrigger value="general">
            <Building2 className="size-4" />
            <span>General</span>
          </TabsTrigger>
          <TabsTrigger value="team">
            <Users className="size-4" />
            <span>Team Members</span>
          </TabsTrigger>
          <TabsTrigger value="billing">
            <CreditCard className="size-4" />
            <span>Billing</span>
          </TabsTrigger>
          <TabsTrigger value="other">
            <Sliders className="size-4" />
            <span>Other Settings</span>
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
                <Card className="shadow-md border bg-card/60 backdrop-blur-md">
                  <CardHeader>
                    <CardTitle className="text-lg">Organization Profile</CardTitle>
                    <CardDescription>
                      Update your organization name and upload a high-resolution logo.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Logo Upload Section */}
                    <div className="flex flex-col gap-3">
                      <Label className="text-sm font-medium">Organization Logo</Label>
                      <div className="flex flex-col sm:flex-row items-center gap-6 p-4 border rounded-2xl bg-muted/20">
                        <div className="relative group flex items-center justify-center size-24 rounded-2xl border bg-background overflow-hidden shadow-inner">
                          {logoPreview ? (
                            <img
                              src={logoPreview}
                              alt="Logo preview"
                              className="size-full object-cover"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-muted-foreground p-3 text-center">
                              <Building2 className="size-8 stroke-[1.5]" />
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col gap-2.5 items-center sm:items-start text-center sm:text-left">
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => fileInputRef.current?.click()}
                              className="h-9 px-4 rounded-xl flex items-center gap-1.5"
                            >
                              <Upload className="size-4" />
                              <span>Upload Logo</span>
                            </Button>
                            {(logoFile || org?.logoUrl) && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={clearLogo}
                                className="h-9 px-3 text-destructive hover:bg-destructive/10 rounded-xl"
                              >
                                <X className="size-4" />
                                <span>Clear</span>
                              </Button>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground max-w-[280px]">
                            Recommended: Square image, PNG or JPG, at least 256x256 pixels. Max size 2MB.
                          </p>
                          <input
                            type="file"
                            ref={fileInputRef}
                            accept="image/*"
                            onChange={handleLogoChange}
                            className="hidden"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Org Name Field */}
                    <div className="space-y-2">
                      <Label htmlFor="org-name" className="text-sm font-medium">Organization Name</Label>
                      <Input
                        id="org-name"
                        type="text"
                        placeholder="e.g. Acme Corp"
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        required
                        className="max-w-md h-10 px-3 rounded-xl"
                      />
                      {generalFieldErrors.orgName && (
                        <p className="text-sm font-medium text-destructive">{generalFieldErrors.orgName}</p>
                      )}
                    </div>
                  </CardContent>
                  <CardFooter className="border-t px-6 py-4 flex flex-col items-end gap-2 bg-muted/10 rounded-b-2xl w-full">
                    {generalFormError && (
                      <p className="text-sm font-medium text-destructive w-full text-right mb-2">{generalFormError}</p>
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
                </Card>
              </form>
            )}
          </TabsContent>

          {/* -------------------- TEAM MEMBERS SETTINGS -------------------- */}
          <TabsContent value="team">
            <Card className="shadow-md border bg-card/60 backdrop-blur-md">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="text-lg">Team Directory</CardTitle>
                  <CardDescription>
                    View and manage the people who have access to this organization.
                  </CardDescription>
                </div>

                {/* Dialog for inviting a new member */}
                <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
                  <DialogTrigger render={
                    <Button size="sm" className="h-9 px-4 rounded-xl flex items-center gap-1.5 font-medium">
                      <UserPlus className="size-4" />
                      <span>Invite Member</span>
                    </Button>
                  } />
                  <DialogContent className="max-w-md rounded-3xl p-6 bg-card/95 backdrop-blur-md border border-border/40 shadow-2xl">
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
                          className="h-10 px-3 rounded-xl bg-background border border-border/40 focus:ring-primary/20"
                        />
                        {inviteFieldErrors.email && (
                          <p className="text-xs font-medium text-destructive">{inviteFieldErrors.email}</p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="role" className="text-xs font-semibold">Role</Label>
                        <select
                          id="role"
                          value={role}
                          onChange={(e) => setRole(e.target.value as any)}
                          className="flex h-10 w-full rounded-xl border border-border/40 bg-background px-3 py-2 text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                          <option value="viewer">Viewer</option>
                          <option value="editor">Editor</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>

                      {inviteFormError && (
                        <p className="text-sm font-medium text-destructive">{inviteFormError}</p>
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
                          <TableHead className="w-[150px]">Role</TableHead>
                          <TableHead className="w-[180px]">Joined Date</TableHead>
                          <TableHead className="w-[100px] text-right">Actions</TableHead>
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
                                  <span className="text-sm font-semibold flex items-center gap-1.5">
                                    {fullName}
                                    {isSelf && (
                                      <span className="text-[10px] tracking-wider px-1.5 py-0.5 border border-primary/20 text-primary font-bold rounded-full bg-primary/5 uppercase scale-90">
                                        You
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-muted-foreground text-sm">
                                {member.email}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-1.5 text-sm font-semibold capitalize">
                                  <ShieldCheck className={cn(
                                    "size-4",
                                    member.role === "owner" ? "text-amber-500 animate-pulse" :
                                    member.role === "admin" ? "text-blue-500" :
                                    member.role === "editor" ? "text-emerald-500" : "text-muted-foreground/80"
                                  )} />
                                  <span className={cn(
                                    member.role === "owner" ? "text-amber-500 font-bold" :
                                    member.role === "admin" ? "text-blue-600" :
                                    member.role === "editor" ? "text-emerald-600" : "text-muted-foreground"
                                  )}>{member.role}</span>
                                </div>
                              </TableCell>
                              <TableCell className="text-muted-foreground text-sm">
                                {joinedDate}
                              </TableCell>
                              <TableCell className="text-right">
                                {member.role === "owner" ? (
                                  <span className="text-xs text-muted-foreground italic px-2">Owner</span>
                                ) : isSelf ? (
                                  <span className="text-xs text-muted-foreground italic px-2">You</span>
                                ) : (
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    disabled={removingUserId === member._id}
                                    onClick={() => handleRemoveMember(member._id, fullName)}
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive rounded-xl transition-all"
                                  >
                                    {removingUserId === member._id ? (
                                      <Loader2 className="size-4 animate-spin" />
                                    ) : (
                                      <Trash2 className="size-4" />
                                    )}
                                  </Button>
                                )}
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

            {/* Pending Invitations Card */}
            <Card className="shadow-md border bg-card/60 backdrop-blur-md mt-6">
              <CardHeader>
                <div className="space-y-1">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Mail className="size-4.5 text-primary" />
                    <span>Pending Invitations</span>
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
          </TabsContent>

          {/* -------------------- BILLING SETTINGS (COMING SOON) -------------------- */}
          <TabsContent value="billing">
            <Card className="relative overflow-hidden border bg-card/60 backdrop-blur-md shadow-md">
              {/* Visual background gradient blur */}
              <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-primary/5 rounded-full blur-3xl pointer-events-none -mr-16 -mt-16" />

              <CardHeader className="border-b bg-muted/5">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <span>Subscription Plan</span>
                  </CardTitle>
                  <div className="px-2.5 py-1 text-xs font-semibold rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
                    <Sparkles className="size-3" />
                    <span>Coming Soon</span>
                  </div>
                </div>
                <CardDescription>
                  Review and update organization plans, payment methods, and invoices.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6 pt-6">
                {/* Active Plan Showcase */}
                <div className="p-6 border rounded-2xl bg-muted/15 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Current Plan</div>
                    <div className="text-2xl font-bold flex items-center gap-2">
                      <span>Developer Sandbox</span>
                      <span className="text-xs font-normal border border-foreground/10 px-2 py-0.5 rounded-full bg-background">Free</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Perfect for prototyping and testing out BMS Core AI inbox capabilities.
                    </p>
                  </div>
                  <Button disabled size="sm" className="h-9 px-4 rounded-xl flex items-center gap-1 text-xs font-medium">
                    <Lock className="size-3.5" />
                    <span>Upgrade Plan</span>
                  </Button>
                </div>

                {/* Future plan benefits mockup */}
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-foreground">Upcoming Professional Plan Benefits</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      "Unbounded AI Maintenance classifications",
                      "Dedicated WhatsApp Number integrations",
                      "Custom SLA reporting & Vendor portals",
                      "Multi-property tenant databases",
                    ].map((benefit, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-sm text-muted-foreground">
                        <ArrowRight className="size-4 text-primary shrink-0" />
                        <span>{benefit}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
              <CardFooter className="border-t bg-muted/10 px-6 py-4 flex items-center justify-between text-xs text-muted-foreground rounded-b-2xl">
                <span>Billing operations securely managed via Stripe.</span>
                <span className="font-medium underline hover:text-foreground cursor-pointer">Learn more about our roadmap</span>
              </CardFooter>
            </Card>
          </TabsContent>

          {/* -------------------- OTHER SETTINGS (COMING SOON) -------------------- */}
          <TabsContent value="other">
            <Card className="relative overflow-hidden border bg-card/60 backdrop-blur-md shadow-md">
              <CardHeader className="border-b bg-muted/5">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <span>Advanced Settings</span>
                  </CardTitle>
                  <div className="px-2.5 py-1 text-xs font-semibold rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
                    <Sparkles className="size-3" />
                    <span>Coming Soon</span>
                  </div>
                </div>
                <CardDescription>
                  Manage API configurations, developer webhooks, and granular security policies.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6 pt-6">
                {/* Feature placeholder grid */}
                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    {
                      title: "API Keys",
                      desc: "Generate secret tokens to interact programmatically with your maintenance inbox API.",
                    },
                    {
                      title: "Webhooks",
                      desc: "Deliver real-time payloads to external endpoints whenever ticket statuses transition.",
                    },
                    {
                      title: "SSO & SAML Security",
                      desc: "Enforce strict single-sign-on requirements for enterprise members.",
                    },
                    {
                      title: "Audit Logs",
                      desc: "Trace all actions, invitations, vendor assignments, and data modifications.",
                    },
                  ].map((item, idx) => (
                    <div key={idx} className="p-4 border rounded-2xl bg-muted/15 flex flex-col gap-1.5 opacity-70 relative group">
                      <div className="absolute top-3 right-3 opacity-20 group-hover:opacity-40 transition-opacity">
                        <Lock className="size-4" />
                      </div>
                      <div className="text-sm font-semibold text-foreground">{item.title}</div>
                      <div className="text-xs text-muted-foreground leading-normal">{item.desc}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
              <CardFooter className="border-t bg-muted/10 px-6 py-4 text-center text-xs text-muted-foreground rounded-b-2xl flex justify-center">
                <span>Have advanced integration needs? Reach out to our developer support team.</span>
              </CardFooter>
            </Card>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  )
}
