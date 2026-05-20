import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router"
import { AppShell } from "../components/layout/app-shell"
import { useQuery } from "convex/react"
import { api } from "../../../../convex/_generated/api"
import { InvitationBanner } from "../components/invitation-banner"

export const Route = createFileRoute("/_authenticated")({
  component: AuthenticatedLayout,
})

function AuthenticatedLayout() {
  const user = useQuery(api.users.viewer)
  const navigate = useNavigate()

  // Note: Handle auth and redirecting inside components is okay if we can't do it in the loader 
  // since convex hooks only work in components.
  if (user === null) {
    navigate({ to: "/login" })
    return null
  }

  if (user && !user.organizationId) {
    navigate({ to: "/onboarding" })
    return null
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-4 w-full h-full">
        <InvitationBanner />
        <Outlet />
      </div>
    </AppShell>
  )
}
