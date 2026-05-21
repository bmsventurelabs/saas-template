import { Link } from "@tanstack/react-router"
import { ShieldAlert, ArrowRight, Sparkles } from "lucide-react"
import { buttonVariants } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

interface PlanLimitBannerProps {
  title?: string
  description?: string
  className?: string
}

export function PlanLimitBanner({
  title = "Plan Limit Reached",
  description = "You have exceeded the resource limits for your current workspace tier. Upgrade your plan to continue using this feature without interruptions.",
  className,
}: PlanLimitBannerProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border border-amber-500/20 bg-gradient-to-r from-amber-500/5 via-rose-500/5 to-amber-500/5 p-6 backdrop-blur-md shadow-lg animate-in fade-in slide-in-from-top-4 duration-300",
        className
      )}
    >
      <div className="absolute top-0 right-0 w-[200px] h-[200px] bg-amber-500/5 rounded-full blur-3xl pointer-events-none -mr-10 -mt-10" />
      
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 relative z-10">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-sm animate-pulse">
            <ShieldAlert className="size-6 stroke-[1.5]" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold tracking-tight text-foreground">
              {title}
            </h3>
            <p className="text-xs text-muted-foreground max-w-2xl leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        <Link
          to="/settings"
          search={{ tab: "billing" }}
          className={cn(
            buttonVariants({ variant: "default", size: "sm" }),
            "h-9 px-4 rounded-xl font-semibold text-xs bg-amber-600 hover:bg-amber-500 text-white dark:bg-amber-500 dark:hover:bg-amber-450 hover:shadow-md transition-all self-start sm:self-center shrink-0 flex items-center gap-1.5 cursor-pointer"
          )}
        >
          <Sparkles className="size-3.5" />
          <span>Upgrade Plan</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </div>
  )
}

