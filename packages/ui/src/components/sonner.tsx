"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner  } from "sonner"
import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from "lucide-react"
import type {ToasterProps} from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4 text-white shrink-0" />
        ),
        info: (
          <InfoIcon className="size-4 text-white shrink-0" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4 text-white shrink-0" />
        ),
        error: (
          <OctagonXIcon className="size-4 text-white shrink-0" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin text-white shrink-0" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:shadow-2xl group-[.toaster]:rounded-xl group-[.toaster]:font-sans group-[.toaster]:text-sm group-[.toaster]:font-medium group-[.toaster]:flex group-[.toaster]:items-center group-[.toaster]:gap-2.5",
          error:
            "group-[.toaster]:!bg-red-600 group-[.toaster]:!text-white group-[.toaster]:!border-transparent",
          success:
            "group-[.toaster]:!bg-emerald-600 group-[.toaster]:!text-white group-[.toaster]:!border-transparent",
          warning:
            "group-[.toaster]:!bg-amber-500 group-[.toaster]:!text-white group-[.toaster]:!border-transparent",
          info:
            "group-[.toaster]:!bg-blue-600 group-[.toaster]:!text-white group-[.toaster]:!border-transparent",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
