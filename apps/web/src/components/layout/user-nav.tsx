import { Avatar, AvatarFallback, AvatarImage } from "@workspace/ui/components/avatar"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { useAuthActions } from "@convex-dev/auth/react"
import { useQuery } from "convex/react"
import { api } from "../../../../../convex/_generated/api"
import { useNavigate } from "@tanstack/react-router"
import { LogOut, User } from "lucide-react"

export function UserNav() {
  const user = useQuery(api.users.viewer)
  const { signOut } = useAuthActions()
  const navigate = useNavigate()

  if (!user) {
    return null
  }

  const initials = `${user.firstName?.[0] || ""}${user.lastName?.[0] || ""}`

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="relative h-9 w-9 rounded-full cursor-pointer ring-offset-background transition-all duration-200 hover:scale-105 active:scale-95 p-0 bg-transparent hover:bg-transparent"
          >
            <Avatar className="h-9 w-9 ring-1 ring-border/50 shadow-xs">
              <AvatarImage src={user.image} alt={user.firstName} />
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <span className="absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-background shadow-xs" />
          </Button>
        }
      />
      <DropdownMenuContent className="w-56 mt-1.5 shadow-md border-border/60" align="end">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="font-normal px-2.5 py-2">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-semibold leading-none text-foreground">{user.firstName} {user.lastName}</p>
              <p className="text-xs leading-none text-muted-foreground mt-0.5">
                {user.email}
              </p>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="bg-border/60" />
        <DropdownMenuGroup>
          <DropdownMenuItem
            onClick={() => navigate({ to: "/profile" })}
            className="cursor-pointer font-medium text-foreground/80 hover:text-foreground transition-colors duration-150 px-2.5 py-2 rounded-lg"
          >
            <User className="mr-2 h-4 w-4 text-muted-foreground transition-colors duration-150 group-hover:text-foreground" />
            <span>Profile</span>
            <DropdownMenuShortcut className="text-muted-foreground/60 text-[10px]">⇧⌘P</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="bg-border/60" />
        <DropdownMenuItem
          onClick={() => {
            signOut()
            navigate({ to: "/login" })
          }}
          className="cursor-pointer font-medium text-destructive/90 hover:text-destructive hover:bg-destructive/5 transition-colors duration-150 px-2.5 py-2 rounded-lg"
        >
          <LogOut className="mr-2 h-4 w-4 text-destructive/80 transition-colors duration-150 group-hover:text-destructive" />
          <span>Log out</span>
          <DropdownMenuShortcut className="text-destructive/60 text-[10px]">⇧⌘Q</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

