"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { SeekrSettings } from "@overseer/seekr-kit/settings.tsx"
import { PageTitle } from "@overseer/ui/page-title"

export default function SettingsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="grid w-full grid-cols-[minmax(0,1fr)] content-start gap-3 px-4 pt-4 pb-10">
        <PageTitle title="Settings" />
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
          <Content />
        </Suspense>
      </main>
    </div>
  )
}

function Content() {
  return <SeekrSettings initial={useSearchParams().get("tab")} />
}
