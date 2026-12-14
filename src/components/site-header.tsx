"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const NAV = [
  { href: "/", label: "Scan" },
  { href: "/scans", label: "History" },
]

export function SiteHeader() {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-lg font-semibold tracking-tight">Seekr</span>
          <span className="text-sm text-muted-foreground">Website QA</span>
        </Link>
        <Suspense fallback={<Nav pathname="" />}>
          <CurrentNav />
        </Suspense>
      </div>
    </header>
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
