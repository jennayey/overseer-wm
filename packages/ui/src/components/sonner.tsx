"use client"

import { CircleAlertIcon, CircleCheckIcon } from "lucide-react"
import { Toaster as Sonner, toast, type ToasterProps } from "sonner"

/** Put one <Toaster /> in an app's layout, then call toast.success() or toast.error() anywhere. */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="top-right"
      icons={{ success: <CircleCheckIcon className="size-5" />, error: <CircleAlertIcon className="size-5" /> }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
          fontFamily: "inherit",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster, toast }
