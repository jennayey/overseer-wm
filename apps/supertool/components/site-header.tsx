"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { FileText, List, Plus, Settings } from "lucide-react"
import { Button } from "@overseer/ui/button"
import { BarSwitcher, type SwitchItem, SuiteShell } from "@overseer/ui/suite-header"

export function SiteShell({ audits, proposals, children }: { audits: SwitchItem[]; proposals: SwitchItem[]; children: ReactNode }) {
  const path = usePathname()
  const at = (p: string) => path.startsWith(p)
  const inProposals = at("/proposals")
  return (
    <SuiteShell
      current="supertool"
      Link={Link}
      nav={[
        { href: "/", label: "My scans", Icon: List, active: path === "/" || at("/audits") },
        { href: "/proposals", label: "Proposals", Icon: FileText, active: inProposals },
        { href: "/settings", label: "Settings", Icon: Settings, active: at("/settings") || at("/import") },
      ]}
      switcher={<BarSwitcher Link={Link} open={path} all={inProposals ? { href: "/proposals", label: "All proposals" } : { href: "/", label: "All scans" }} items={inProposals ? proposals : audits} />}
      action={
        <Button asChild size="sm">
          <Link href="/audits/new">
            <Plus />
            New Scan
          </Link>
        </Button>
      }
    >
      {children}
    </SuiteShell>
  )
}
