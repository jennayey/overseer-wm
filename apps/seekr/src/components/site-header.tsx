"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { SuiteHeader } from "@overseer/ui/suite-header"
import { cn } from "@overseer/ui/utils"

const NAV = [
  { href: "/", label: "Scan" },
  { href: "/scans", label: "History" },
  { href: "/checklist", label: "Checklist" },
]

/** The shared Overseer bar, with Seekr's own pages on the right of the app switcher. */
export function SiteHeader() {
  return (
    <SuiteHeader current="seekr">
      <Suspense fallback={<Nav pathname="" />}>
        <CurrentNav />
      </Suspense>
    </SuiteHeader>
  )
}

function CurrentNav() {
  return <Nav pathname={usePathname()} />
}

function Nav({ pathname }: { pathname: string }) {
  return (
    <nav className="flex items-center gap-4 text-sm">
      {NAV.map((n) => {
        const active =
          n.href === "/"
            ? pathname === "/"
            : pathname.startsWith(n.href) || (n.href === "/scans" && pathname.startsWith("/compare"))
        return (
          <Link
            key={n.href}
            href={n.href}
            className={cn(
              "transition-colors hover:text-foreground",
              active ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {n.label}
          </Link>
        )
      })}
    </nav>
  )
}
