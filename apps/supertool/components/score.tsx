import { Badge } from "@overseer/ui/badge"
import { tierOf } from "@/lib/audit/scoring"

export function ScoreBadge({ total }: { total: number | null }) {
  if (total === null) return <span className="text-muted-foreground">-</span>
  const { tier, label } = tierOf(total)
  return (
    <span className="inline-flex items-center gap-2 tabular-nums">
      <span className="font-medium">{total}/20</span>
      <Badge variant={tier === "critical" ? "destructive" : tier === "leaking" ? "secondary" : "outline"}>{label}</Badge>
    </span>
  )
}

export function PassBadge({ pass }: { pass: boolean | null }) {
  return <Badge variant={pass === false ? "destructive" : pass ? "outline" : "secondary"}>{pass === true ? "Pass" : pass === false ? "Fail" : "Unsure"}</Badge>
}
