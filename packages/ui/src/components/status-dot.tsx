import { cn } from "../lib/utils"

const TONES = { good: "bg-green-600", idle: "bg-zinc-400", strong: "bg-foreground", busy: "bg-zinc-400 motion-safe:animate-pulse", open: "border border-zinc-500" }

/** A small dot before a status word. The word always says it too, so color is never the only sign. */
export function StatusDot({ tone, className }: { tone: keyof typeof TONES; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", TONES[tone], className)} />
}
