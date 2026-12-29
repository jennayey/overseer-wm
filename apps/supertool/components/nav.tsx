"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@overseer/ui/utils"

const NAV = [
  { href: "/", label: "Audits" },
  { href: "/proposals", label: "Proposals" },
  { href: "/cases", label: "Case studies" },
  { href: "/partners", label: "Partners" },
  { href: "/checklist", label: "Checklist" },
]

export function Nav() {
  const path = usePathname()
  return (
    <nav aria-label="Supertool" className="flex items-center gap-4 text-sm">
      {NAV.map((n) => {
        const on = n.href === "/" ? path === "/" || path.startsWith("/audits") : path.startsWith(n.href)
        return (
          <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={cn("whitespace-nowrap transition-colors hover:text-foreground", on ? "font-medium text-foreground" : "text-muted-foreground")}>
            {n.label}
          </Link>
        )
      })}
    </nav>
  )
}
