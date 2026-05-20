import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { useMutation, useQuery } from "convex/react"
import { api } from "../../../../convex/_generated/api"
import { useState, useRef } from "react"
import { useAuthActions } from "@convex-dev/auth/react"
import { toast } from "sonner"
import { Upload, X, Loader2, Mail } from "lucide-react"
import { handleFormError } from "../lib/handle-error"

export const Route = createFileRoute("/onboarding")({
  component: OnboardingPage,
})

function OnboardingPage() {
  const user = useQuery(api.users.viewer)
  const invitations = useQuery(api.invitations.listPendingForUser)
  const createOrg = useMutation(api.organizations.create)
  const accept = useMutation(api.invitations.accept)
  const decline = useMutation(api.invitations.decline)
  const generateUploadUrl = useMutation(api.organizations.generateUploadUrl)
  const navigate = useNavigate()
  const { signOut } = useAuthActions()

  const [name, setName] = useState("")
  const [logo, setLogo] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setLogo(file)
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

  // Redirect to dashboard if already onboarded
  if (user && user.organizationId) {
    navigate({ to: "/" })
  }

  const handleAccept = async (id: any, orgName: string) => {
    setProcessingId(id)
    try {
      await accept({ invitationId: id })
      toast.success(`Successfully joined ${orgName}!`)
      navigate({ to: "/" })
    } catch (err) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : "Failed to accept invitation")
    } finally {
      setProcessingId(null)
    }
  }

  const handleDecline = async (id: any, orgName: string) => {
    if (!confirm(`Are you sure you want to decline the invitation to join ${orgName}?`)) return
    setProcessingId(id)
    try {
      await decline({ invitationId: id })
      toast.success(`Declined invitation to join ${orgName}`)
    } catch (err) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : "Failed to decline invitation")
    } finally {
      setProcessingId(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFieldErrors({})
    setFormError(null)

    if (!name.trim()) {
      setFieldErrors({ name: "Organization name is required" })
      return
    }

    setLoading(true)
    try {
      let logoUrl = undefined
      if (logo) {
        const postUrl = await generateUploadUrl()
        const result = await fetch(postUrl, {
          method: "POST",
          headers: { "Content-Type": logo.type },
          body: logo,
        })
        if (!result.ok) throw new Error("Failed to upload logo")
        const { storageId } = await result.json()
        logoUrl = storageId
      }
      await createOrg({ name, logoUrl })
      toast.success("Organization created successfully")
      navigate({ to: "/" })
    } catch (err) {
      console.error(err)
      handleFormError({
        error: err,
        setFieldErrors,
        setFormError,
      })
    } finally {
      setLoading(false)
    }
  }

  if (user === undefined) return <div>Loading...</div>

  if (user === null) {
    navigate({ to: "/login" })
    return null
  }

  return (
    <div className="flex min-h-svh p-6 items-center justify-center">
      <div className="flex max-w-md w-full flex-col gap-6 text-sm leading-loose border p-8 rounded-2xl shadow-lg bg-card">
        <div className="space-y-5">
          {/* Pending Invitations Section */}
          {invitations && invitations.length > 0 && (
            <div className="space-y-4 pb-4 border-b border-border/40">
              <h2 className="text-lg font-bold flex items-center gap-2 text-primary">
                <Mail className="size-4.5" />
                <span>Pending Invitations</span>
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                You've been invited to join the following workspaces. Accept an invitation to join, or create a brand new organization below.
              </p>
              <div className="space-y-2.5">
                {invitations.map((inv) => {
                  const daysLeft = Math.max(0, Math.ceil((inv.expiresAt - Date.now()) / (1000 * 60 * 60 * 24)))
                  return (
                    <div
                      key={inv._id}
                      className="p-3.5 rounded-2xl bg-muted/40 border border-border/60 flex flex-col gap-3 shadow-xs hover:border-primary/20 transition-all duration-200"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-foreground text-sm truncate">{inv.organizationName}</span>
                        <span className="text-xs text-muted-foreground mt-0.5 capitalize">
                          Role: <span className="font-semibold text-foreground">{inv.role}</span> &middot; Expires in {daysLeft} {daysLeft === 1 ? 'day' : 'days'}
                        </span>
                        <span className="text-[10px] text-muted-foreground/60 mt-0.5">
                          Invited by {inv.inviterName}
                        </span>
                      </div>
                      <div className="flex gap-2 justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={processingId !== null}
                          onClick={() => handleDecline(inv._id, inv.organizationName)}
                          className="h-8 px-3 rounded-lg border-border/40 hover:bg-destructive/10 hover:text-destructive text-xs font-medium cursor-pointer"
                        >
                          Decline
                        </Button>
                        <Button
                          size="sm"
                          disabled={processingId !== null}
                          onClick={() => handleAccept(inv._id, inv.organizationName)}
                          className="h-8 px-3 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold cursor-pointer"
                        >
                          {processingId === inv._id ? "Accepting..." : "Accept"}
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="relative flex items-center justify-center my-4">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border/40" />
                </div>
                <span className="relative bg-card px-3 text-xs text-muted-foreground uppercase font-bold tracking-wider">
                  Or Create New
                </span>
              </div>
            </div>
          )}

          <h1 className="text-2xl font-bold text-center">Create Organization</h1>
          <p className="text-center text-muted-foreground">
            Get started by creating a new organization workspace.
          </p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col items-center justify-center pt-2">
              <div className="space-y-2 flex flex-col items-center">
                <Label htmlFor="logo" className="text-center text-xs font-semibold">Logo (Optional)</Label>
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="group relative flex aspect-square w-32 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/60 hover:border-primary/50 bg-muted/15 transition-all duration-200 shadow-sm overflow-hidden"
                >
                  {logoPreview ? (
                    <>
                      <img 
                        src={logoPreview} 
                        alt="Preview" 
                        className="h-full w-full object-cover" 
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setLogo(null)
                          setLogoPreview(null)
                          if (fileInputRef.current) fileInputRef.current.value = ""
                        }}
                        className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/95 transition-colors shadow-md"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-muted-foreground/60 group-hover:text-primary transition-colors">
                      <Upload className="h-6 w-6 stroke-[1.5]" />
                      <span className="text-xs font-medium">Upload File</span>
                    </div>
                  )}
                  <input
                    id="logo"
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handleLogoChange}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="name" className="text-xs font-semibold">Organization Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Acme Corp"
                required
                className="h-10 px-3 rounded-xl bg-background border border-border/40 focus:ring-primary/20"
              />
              {fieldErrors.name && (
                <p className="text-sm font-medium text-destructive">{fieldErrors.name}</p>
              )}
            </div>
            {formError && (
              <p className="text-sm font-medium text-destructive w-full text-center">{formError}</p>
            )}
            <Button type="submit" className="w-full h-10 rounded-xl cursor-pointer" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {loading ? "Creating..." : "Create Organization"}
            </Button>
          </form>
          <Button variant="ghost" className="w-full h-10 rounded-xl cursor-pointer hover:bg-muted/10" onClick={() => signOut()}>
            Sign out
          </Button>
        </div>
      </div>
    </div>
  )
}
