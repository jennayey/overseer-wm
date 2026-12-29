"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { GlobalSettings } from "@overseer/settings/api-keys"
import { PageTitle } from "@overseer/ui/page-title"
import { SettingsTabs } from "@overseer/ui/settings-tabs"
import { Keywords } from "@/components/keywords"
import { ScanDefaultsTab } from "@/components/scan-defaults"
import { SiteHeader } from "@/components/site-header"

export default function SettingsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="grid w-full grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 pt-8 pb-16 sm:px-8">
        <PageTitle title="Settings" />
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
          <Content />
        </Suspense>
      </main>
    </div>
  )
}

function Content() {
  const params = useSearchParams()
  return (
    <SettingsTabs
      initial={params.get("tab")}
      tabs={[
        { id: "defaults", label: "Scan defaults", content: <ScanDefaultsTab /> },
        { id: "keywords", label: "Keywords", content: <Keywords /> },
        { id: "global", label: "Global", content: <GlobalSettings /> },
      ]}
    />
  )
}
