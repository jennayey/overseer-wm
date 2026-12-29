import type { ReactNode } from "react"

/** The heading of a list screen. Links to the app's other list screens sit next to it in gray. */
export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-xl font-semibold tracking-tight [&_a]:text-muted-foreground [&_a]:transition-colors [&_a:hover]:text-foreground">
      <h1>{title}</h1>
      {children}
    </div>
  )
}
