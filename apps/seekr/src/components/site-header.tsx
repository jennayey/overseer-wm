"use client"

import Link from "next/link"
import { Button } from "@overseer/ui/button"
import { MissingSettings } from "@overseer/settings/missing-settings"
import { SuiteHeader } from "@overseer/ui/suite-header"
import { useScans } from "@/components/scan-provider"

export function SiteHeader() {
  const { state, reset } = useScans()
  return (
    <>
      <SuiteHeader
        current="seekr"
        title={<Link href="/">Seekr</Link>}
        action={
          <Button asChild size="sm">
            {/* A finished report shows on the new scan screen, so clear it to get the empty form. */}
            <Link href="/scans/new" onClick={() => state.status !== "running" && reset()}>
              New Scan
            </Link>
          </Button>
        }
        settings={(icon, props) => (
          <Link href="/settings" {...props}>
            {icon}
          </Link>
        )}
      />
      <MissingSettings app="seekr" />
    </>
  )
}
