"use client"

import type { ReactNode } from "react"
import { Gauge, House, LayoutDashboard, LayoutGrid, LogOut, ScanSearch, Settings, UserRound } from "lucide-react"
import { Button } from "./button"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"

export type SuiteApp = "home" | "seekr" | "dashboard" | "supertool"

const APPS = [
  { id: "dashboard", href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "seekr", href: "/seekr", label: "Seekr", Icon: ScanSearch },
  { id: "supertool", href: "/supertool", label: "Supertool", Icon: Gauge },
  { id: "home", href: "/", label: "Home", Icon: House },
] as const

const tileClass =
  "grid cursor-pointer justify-items-center gap-2 rounded-lg px-2 py-3 text-sm text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:size-8 [&_svg]:text-foreground"

/**
 * The bar across the top of every Overseer app: name, main button, settings, apps, profile.
 * Apps live in separate zones, so links between them are plain <a> tags (a full page load). An app
 * passes its own <Link>s, so moving around inside it does not reload the page and stop a scan.
 */
export function SuiteHeader({
  current,
  title,
  action,
  settings,
}: {
  current: SuiteApp
  /** The app's name, as a link to its first screen. */
  title: ReactNode
  /** The main button, such as New Scan. */
  action?: ReactNode
  /** Makes the link to the app's settings around the icon. */
  settings: (icon: ReactNode, props: { "aria-label": string }) => ReactNode
}) {
  return (
    <header className="flex w-full items-center justify-between gap-3 px-4 py-5 sm:px-8 sm:pt-10 sm:pb-6">
      <div className="min-w-0 truncate text-2xl font-semibold tracking-tight sm:text-3xl">{title}</div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        {action}
        <Button asChild variant="ghost" size="icon">
          {settings(<Settings />, { "aria-label": "Settings" })}
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="More apps" className="data-[state=open]:bg-accent">
              <LayoutGrid />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[356px] rounded-xl p-3">
            <p className="text-sm font-medium">More apps</p>
            <nav aria-label="Apps" className="mt-2 grid grid-cols-3">
              {APPS.filter((app) => app.id !== current).map(({ id, href, label, Icon }) => (
                <a key={id} href={href} className={tileClass}>
                  <Icon aria-hidden />
                  {label}
                </a>
              ))}
            </nav>
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger
            aria-label="Profile"
            className="ml-1 grid size-9 place-items-center rounded-full bg-secondary text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:text-foreground sm:size-12"
          >
            <UserRound aria-hidden className="size-5 sm:size-6" />
          </PopoverTrigger>
          <PopoverContent align="end" className="w-40 rounded-xl p-3">
            <p className="text-sm font-medium">Profile</p>
            <form action="/api/logout" method="post" className="mt-2 grid">
              <button type="submit" className={tileClass}>
                <LogOut aria-hidden />
                Log out
              </button>
            </form>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  )
}
