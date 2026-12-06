"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme = "dark" } = useTheme()

  return (
    <Sonner
      theme={resolvedTheme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-5 text-success" strokeWidth={1.75} />
        ),
        info: (
          <InfoIcon className="size-5 text-info" strokeWidth={1.75} />
        ),
        warning: (
          <TriangleAlertIcon className="size-5 text-warning" strokeWidth={1.75} />
        ),
        error: (
          <OctagonXIcon className="size-5 text-destructive" strokeWidth={1.75} />
        ),
        loading: (
          <Loader2Icon className="size-5 animate-spin text-copper" strokeWidth={1.75} />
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
            "cn-toast rounded-lg border border-border bg-popover text-popover-foreground shadow-xl font-sans text-sm",
          actionButton:
            "!bg-transparent !text-copper !font-semibold !px-3 !min-h-10 !rounded-sm",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
