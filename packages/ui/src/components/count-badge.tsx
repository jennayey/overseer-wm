import type { ReactNode } from "react"
import { cn } from "../lib/utils"

/** The small number pill on a tab. Shows nothing at 0. `label` is read out after the number, such as "not done". */
export function CountBadge({ count, active = false, label }: { count: number; active?: boolean; label?: ReactNode }) {
  if (count <= 0) return null
  return (
    <span
      data-slot="count-badge"
      className={cn(
        "inline-flex h-4 min-w-[22px] shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] leading-none font-medium tabular-nums",
        active ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
      )}
    >
      {count}
      {label && <span className="sr-only"> {label}</span>}
    </span>
  )
}
