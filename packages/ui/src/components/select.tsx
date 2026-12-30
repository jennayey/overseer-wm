import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "../lib/utils"

/** The browser's own select with the kit's look. className sets the width. */
function Select({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <span className={cn("relative inline-block", className)}>
      <select
        data-slot="select"
        className="h-8 w-full appearance-none truncate rounded-md border border-input bg-card py-1 pr-8 pl-2.5 pointer-coarse:h-9 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
        {...props}
      >
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
    </span>
  )
}

export { Select }
