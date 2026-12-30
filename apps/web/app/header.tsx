"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { MissingSettings } from "@overseer/settings/missing-settings"
import { usePathname } from "next/navigation"
import { LayoutGrid, Settings } from "lucide-react"
import { SuiteShell } from "@overseer/ui/suite-header"

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname()
  return (
    <SuiteShell
      current="home"
      Link={Link}
      nav={[
        { href: "/", label: "Overview", Icon: LayoutGrid, active: path === "/" },
        { href: "/settings", label: "Settings", Icon: Settings, active: path.startsWith("/settings") },
      ]}
      switcher={<span className="px-2 text-sm font-medium">{path.startsWith("/settings") ? "Settings" : "Overview"}</span>}
    >
      <MissingSettings app="home" />
      {children}
    </SuiteShell>
  )
}
