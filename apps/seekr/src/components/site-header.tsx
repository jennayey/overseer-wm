"use client"

import { type ReactNode, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { GitCompare, List, Plus, Settings } from "lucide-react"
import { Button } from "@overseer/ui/button"
import { MissingSettings } from "@overseer/settings/missing-settings"
import { BarSwitcher, SuiteShell } from "@overseer/ui/suite-header"
import { useScans } from "@/components/scan-provider"
import { fetchScans, type ScanSummary } from "@/lib/saved-scans"

const when = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" })

export function SiteShell({ children }: { children: ReactNode }) {
  const { state, reset } = useScans()
  const path = usePathname()
  const [scans, setScans] = useState<ScanSummary[]>([])
  // Loaded again after a scan is saved, so the new one is in the dropdown too.
  const saved = state.status === "done" ? `${state.report.id} ${state.saved}` : state.status
  useEffect(() => {
    fetchScans({ limit: 2000 }).then((s) => setScans(s ?? []), () => {})
  }, [saved])
  const at = (p: string) => path.startsWith(p)
  return (
    <SuiteShell
      current="seekr"
      Link={Link}
      nav={[
        { href: "/", label: "My scans", Icon: List, active: path === "/" || at("/scans") },
        { href: "/compare", label: "Compare", Icon: GitCompare, active: at("/compare") },
        { href: "/settings", label: "Settings", Icon: Settings, active: at("/settings") },
      ]}
      switcher={
        <BarSwitcher
          Link={Link}
          all={{ href: "/", label: "All scans" }}
          open={path}
          items={scans.map((s) => ({ href: `/scans/${encodeURIComponent(s.id)}`, label: s.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), hint: when(s.finishedAt) }))}
        />
      }
      action={
        <Button asChild size="sm">
          {/* A finished report shows on the new scan screen, so clear it to get the empty form. */}
          <Link href="/scans/new" onClick={() => state.status !== "running" && reset()}>
            <Plus />
            New Scan
          </Link>
        </Button>
      }
    >
      <MissingSettings app="seekr" />
      {children}
    </SuiteShell>
  )
}
