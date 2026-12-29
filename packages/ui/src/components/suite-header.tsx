import type { ReactNode } from "react"
import { cn } from "../lib/utils"
import { ApiStatus } from "./api-status"

export type SuiteApp = "home" | "seekr" | "dashboard" | "supertool"

const APPS: { id: SuiteApp; href: string; label: string }[] = [
  { id: "seekr", href: "/seekr", label: "Seekr" },
  { id: "dashboard", href: "/dashboard", label: "Dashboard" },
  { id: "supertool", href: "/supertool", label: "Supertool" },
]

/**
 * The bar across the top of every Overseer app. Apps live in separate zones,
 * so links between them are plain <a> tags (a full page load), not <Link>.
 * `children` is the current app's own navigation.
 */
export function SuiteHeader({ current, children }: { current: SuiteApp; children?: ReactNode }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 max-lg:overflow-x-auto max-lg:whitespace-nowrap max-lg:[&>*]:shrink-0">
        <a href="/" className="text-lg font-semibold tracking-tight">
          Overseer
        </a>
        <nav aria-label="Apps" className="flex items-center gap-1 text-sm">
          {APPS.map((app) => (
            <a
              key={app.id}
              href={app.href}
              aria-current={app.id === current ? "page" : undefined}
              className={cn(
                "rounded-md px-2.5 py-1.5 transition-colors hover:bg-accent hover:text-foreground",
                app.id === current ? "bg-accent font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              {app.label}
            </a>
          ))}
        </nav>
        {children ? <div className="flex items-center gap-4 border-l pl-6 text-sm">{children}</div> : null}
        <div className="ml-auto flex items-center gap-6">
          <ApiStatus />
          <form action="/api/logout" method="post">
            <button type="submit" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Log out
            </button>
          </form>
        </div>
      </div>
    </header>
  )
}
