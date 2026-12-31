"use client"

import { type ComponentType, type ReactNode, useEffect, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { Check, ChevronsUpDown, Gauge, House, LayoutDashboard, LogOut, Menu, PanelLeft, ScanSearch, Search, UserRound, X } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { cn } from "../lib/utils"
import { Button } from "./button"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import { UnsavedChanges } from "./unsaved-changes"

export type SuiteApp = "home" | "seekr" | "dashboard" | "supertool"

// The names people see in the tool switcher. The ids and addresses keep the original names.
const APPS = [
  { id: "home", href: "/", label: "Dashboard", Icon: House },
  { id: "dashboard", href: "/dashboard", label: "Clients and Projects", Icon: LayoutDashboard },
  { id: "seekr", href: "/seekr", label: "Website QA", Icon: ScanSearch },
  { id: "supertool", href: "/supertool", label: "Audits and Proposal", Icon: Gauge },
] as const

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>
export type NavItem = { href: string; label: string; Icon: Icon; active: boolean }
/** The app's own <Link>, so moving around inside it does not reload the page and stop a scan. */
type LinkType = ComponentType<{ href: string; className?: string; onClick?: () => void; "aria-current"?: "page" | "true"; "aria-label"?: string; title?: string; children?: ReactNode }>

const focus = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
const row = cn("flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-sm transition-colors hover:bg-accent pointer-coarse:h-10 [&_svg]:size-4 [&_svg]:shrink-0", focus)

// Open or collapsed is remembered in this browser, for every app.
const KEY = "overseer-sidebar"
const listeners = new Set<() => void>()
function useCollapsed() {
  const collapsed = useSyncExternalStore(
    (fn) => (listeners.add(fn), () => void listeners.delete(fn)),
    () => localStorage.getItem(KEY) === "collapsed",
    () => false,
  )
  const toggle = () => {
    localStorage.setItem(KEY, collapsed ? "open" : "collapsed")
    listeners.forEach((fn) => fn())
  }
  return [collapsed, toggle] as const
}

function ToolSwitcher({ current, small }: { current: SuiteApp; small?: boolean }) {
  const app = APPS.find((a) => a.id === current)!
  return (
    <Popover>
      <PopoverTrigger aria-label={`${app.label}, switch tool`} className={cn(row, "min-w-0 font-medium data-[state=open]:bg-accent", small && "justify-center px-0")}>
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground [&_svg]:size-3!">
          <app.Icon aria-hidden />
        </span>
        {!small && (
          <>
            <span className="min-w-0 flex-1 truncate text-left">{app.label}</span>
            <ChevronsUpDown aria-hidden className="text-muted-foreground" />
          </>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-1">
        <nav aria-label="Tools">
          {/* Apps live in separate zones, so these are plain links (a full page load). */}
          {APPS.map(({ id, href, label, Icon }) => (
            <a key={id} href={href} aria-current={id === current ? "true" : undefined} className={row}>
              <Icon aria-hidden />
              <span className="flex-1">{label}</span>
              {id === current && <Check aria-hidden />}
            </a>
          ))}
        </nav>
      </PopoverContent>
    </Popover>
  )
}

function SidebarBody({ current, nav, Link, small, onNavigate }: { current: SuiteApp; nav: NavItem[]; Link: LinkType; small?: boolean; onNavigate?: () => void }) {
  return (
    <>
      <nav aria-label="Pages" className="grid content-start gap-0.5 p-2">
        {nav.map(({ href, label, Icon, active }) => (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            aria-label={small ? label : undefined}
            title={small ? label : undefined}
            className={cn(row, active ? "bg-accent font-medium" : "text-muted-foreground hover:text-foreground", small && "justify-center px-0")}
          >
            <Icon aria-hidden />
            {!small && label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto border-t p-2">
        <Popover>
          <PopoverTrigger aria-label="Profile" className={cn(row, "data-[state=open]:bg-accent", small && "justify-center px-0")}>
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-input [&_svg]:size-3!">
              <UserRound aria-hidden />
            </span>
            {!small && <span className="flex-1 text-left">Profile</span>}
          </PopoverTrigger>
          <PopoverContent align="start" side="top" className="w-48 p-1">
            <form action="/api/logout" method="post">
              <button type="submit" className={row}>
                <LogOut aria-hidden />
                Log out
              </button>
            </form>
          </PopoverContent>
        </Popover>
      </div>
    </>
  )
}

/**
 * The frame of every Overseer app: the sidebar with the tool switcher and the tool's pages, and a slim
 * bar on top of the right panel. The bar has the switcher on the left and the page's buttons on the right.
 */
export function SuiteShell({
  current,
  nav,
  Link,
  switcher,
  action,
  children,
}: {
  current: SuiteApp
  nav: NavItem[]
  Link: LinkType
  /** What is open now, usually a BarSwitcher. */
  switcher?: ReactNode
  /** The tool's main button, such as New Scan. Pages add theirs with BarActions. */
  action?: ReactNode
  children: ReactNode
}) {
  const [collapsed, toggle] = useCollapsed()
  const [menu, setMenu] = useState(false)
  return (
    <div className="flex min-h-dvh w-full">
      <aside className={cn("sticky top-0 flex h-dvh shrink-0 flex-col border-r max-md:hidden", collapsed ? "w-13" : "w-56")}>
        <div className="flex h-12 shrink-0 items-center border-b px-2">
          <ToolSwitcher current={current} small={collapsed} />
        </div>
        <SidebarBody current={current} nav={nav} Link={Link} small={collapsed} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-12 flex-wrap items-center gap-x-1 border-b bg-background px-3 sm:px-4 md:pl-2">
          <DialogPrimitive.Root open={menu} onOpenChange={setMenu}>
            <DialogPrimitive.Trigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Open the menu" className="md:hidden">
                <Menu />
              </Button>
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50" />
              <DialogPrimitive.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-background shadow-lg outline-none">
                <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>
                <div className="flex h-12 shrink-0 items-center gap-1 border-b px-2">
                  <ToolSwitcher current={current} />
                  <DialogPrimitive.Close asChild>
                    <Button variant="ghost" size="icon-sm" aria-label="Close the menu">
                      <X />
                    </Button>
                  </DialogPrimitive.Close>
                </div>
                <SidebarBody current={current} nav={nav} Link={Link} onNavigate={() => setMenu(false)} />
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>
          <Button variant="ghost" size="icon-sm" aria-label={collapsed ? "Open the sidebar" : "Collapse the sidebar"} aria-expanded={!collapsed} onClick={toggle} className="text-muted-foreground max-md:hidden">
            <PanelLeft />
          </Button>
          <div className="flex h-12 min-w-0 flex-1 items-center">{switcher}</div>
          {/* Filled by BarActions. On phones the page's buttons get their own row. */}
          <div id="suite-actions" className="flex items-center gap-1.5 empty:hidden max-md:order-last max-md:-mx-3 max-md:w-screen max-md:overflow-x-auto max-md:px-3 max-md:pb-2" />
          {action && <div className="flex shrink-0 items-center md:ml-1.5">{action}</div>}
        </header>
        {children}
      </div>
      <UnsavedChanges />
    </div>
  )
}

/** Puts a page's buttons in the bar on top, before the tool's main button. */
export function BarActions({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setSlot(document.getElementById("suite-actions"))
    return () => setSlot(null)
  }, [])
  return slot && createPortal(children, slot)
}

export type SwitchItem = { href: string; label: string; hint?: string }

/** The dropdown in the bar: the whole list, or the scan, client or project that is open, to jump to another. */
export function BarSwitcher({ all, items, open, parent, page, Link }: { all: { href: string; label: string }; items: SwitchItem[]; /** The address of what is open. */ open?: string; parent?: SwitchItem; /** What this page is about the open one, such as Proposal. Shown after the name. */ page?: string; Link: LinkType }) {
  const [shown, setShown] = useState(false)
  const [q, setQ] = useState("")
  const now = items.find((i) => i.href === open)
  const text = q.trim().toLowerCase()
  const found = items.filter((i) => `${i.label} ${i.hint ?? ""}`.toLowerCase().includes(text)).slice(0, 50)
  const close = () => {
    setShown(false)
    setQ("")
  }
  return (
    <div className="flex min-w-0 items-center text-sm">
      {parent && (
        <>
          <Link href={parent.href} className={cn("min-w-0 truncate rounded-md px-2 py-1 text-muted-foreground hover:text-foreground max-sm:hidden", focus)}>
            {parent.label}
          </Link>
          <span aria-hidden className="text-muted-foreground/60 max-sm:hidden">/</span>
        </>
      )}
      <Popover open={shown} onOpenChange={(o) => (o ? setShown(true) : close())}>
        <PopoverTrigger className={cn("flex h-7 min-w-0 items-center gap-1.5 rounded-md px-2 font-medium hover:bg-accent data-[state=open]:bg-accent pointer-coarse:h-9", focus)}>
          <span className="truncate">{now?.label ?? all.label}</span>
          <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-0">
          <div className="flex items-center gap-2 border-b px-3">
            <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <input aria-label="Find" placeholder="Find" value={q} onChange={(e) => setQ(e.target.value)} className="h-9 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm" />
          </div>
          <div className="max-h-80 overflow-y-auto p-1">
            {!text && (
              <Link href={all.href} onClick={close} className={cn(row, "font-medium")}>
                <span className="flex-1">{all.label}</span>
                {!now && <Check aria-hidden />}
              </Link>
            )}
            {found.map((i) => (
              <Link key={i.href} href={i.href} onClick={close} aria-current={i === now ? "true" : undefined} className={row}>
                <span className="min-w-0 flex-1 truncate">{i.label}</span>
                {i.hint && <span className="shrink-0 text-xs text-muted-foreground">{i.hint}</span>}
                {i === now && <Check aria-hidden />}
              </Link>
            ))}
            {!found.length && <p className="px-2 py-3 text-sm text-muted-foreground">Nothing found.</p>}
          </div>
        </PopoverContent>
      </Popover>
      {page && (
        <>
          <span aria-hidden className="text-muted-foreground/60">/</span>
          <span aria-current="page" className="shrink-0 px-2 text-muted-foreground">
            {page}
          </span>
        </>
      )}
    </div>
  )
}
