"use client"

import Link from "next/link"
import { Button } from "@overseer/ui/button"
import { SuiteHeader } from "@overseer/ui/suite-header"

export function SiteHeader() {
  return (
    <SuiteHeader
      current="supertool"
      title={<Link href="/">Supertool</Link>}
      action={
        <Button asChild size="sm">
          <Link href="/audits/new">New Scan</Link>
        </Button>
      }
      settings={(icon, props) => (
        <Link href="/settings" {...props}>
          {icon}
        </Link>
      )}
    />
  )
}
