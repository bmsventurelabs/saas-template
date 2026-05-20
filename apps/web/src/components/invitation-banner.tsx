import * as React from "react"
import { useQuery, useMutation } from "convex/react"
import { api } from "../../../../convex/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Mail, Check, X } from "lucide-react"
import { toast } from "sonner"

export function InvitationBanner() {
  const invitations = useQuery(api.invitations.listPendingForUser)
  const accept = useMutation(api.invitations.accept)
  const decline = useMutation(api.invitations.decline)
  
  const [processingId, setProcessingId] = React.useState<string | null>(null)

  if (!invitations || invitations.length === 0) return null

  const handleAccept = async (id: any, orgName: string) => {
    setProcessingId(id)
    try {
      await accept({ invitationId: id })
      toast.success(`Successfully joined ${orgName}!`)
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

  return (
    <div className="w-full flex flex-col gap-2.5 px-4 py-3 bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 border-b border-primary/20 backdrop-blur-md animate-in slide-in-from-top duration-300 shrink-0">
      {invitations.map((inv) => {
        const daysLeft = Math.max(0, Math.ceil((inv.expiresAt - Date.now()) / (1000 * 60 * 60 * 24)))
        return (
          <div
            key={inv._id}
            className="max-w-7xl mx-auto w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-card/65 backdrop-blur-xs border border-primary/15 shadow-sm transition-all duration-300 hover:shadow-md hover:border-primary/25"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 shadow-xs animate-pulse">
                <Mail className="size-4.5 stroke-[1.5]" />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="text-sm font-semibold tracking-tight text-foreground/90">
                  You've been invited to join <span className="font-bold text-primary">{inv.organizationName}</span> as a <span className="font-bold capitalize">{inv.role}</span>
                </div>
                <div className="text-xs text-muted-foreground/75 mt-0.5">
                  Invited by <span className="font-semibold">{inv.inviterName}</span> &middot; Expires in {daysLeft} {daysLeft === 1 ? 'day' : 'days'}
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <Button
                variant="outline"
                size="sm"
                disabled={processingId !== null}
                onClick={() => handleDecline(inv._id, inv.organizationName)}
                className="h-8 px-3 rounded-lg cursor-pointer hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-colors border-border/40 text-xs font-semibold"
              >
                <X className="size-3.5 mr-1" />
                Decline
              </Button>
              <Button
                size="sm"
                disabled={processingId !== null}
                onClick={() => handleAccept(inv._id, inv.organizationName)}
                className="h-8 px-3 rounded-lg cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-xs font-semibold shadow-xs flex items-center gap-1"
              >
                <Check className="size-3.5" />
                {processingId === inv._id ? "Accepting..." : "Accept"}
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
