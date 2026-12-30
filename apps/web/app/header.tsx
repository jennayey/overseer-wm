"use client"

import Link from "next/link"
import { MissingSettings } from "@overseer/settings/missing-settings"
import { SuiteHeader } from "@overseer/ui/suite-header"

export function Header() {
  return (
    <>
      <SuiteHeader
        current="home"
        title={<Link href="/">Overseer</Link>}
        settings={(icon, props) => (
          <Link href="/settings" {...props}>
            {icon}
          </Link>
        )}
      />
      <MissingSettings app="home" />
    </>
  )
}
