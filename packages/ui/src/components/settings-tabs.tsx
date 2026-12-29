"use client"

import { type ReactNode, useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs"

/** The tabs of a settings page. The open tab is kept in the address (?tab=), so it can be linked to. */
export function SettingsTabs({ tabs, initial }: { tabs: { id: string; label: string; content: ReactNode }[]; initial?: string | null }) {
  const [tab, setTab] = useState(tabs.some((t) => t.id === initial) ? initial! : tabs[0].id)
  return (
    <Tabs
      value={tab}
      onValueChange={(next) => {
        setTab(next)
        window.history.replaceState(null, "", `?tab=${next}`)
      }}
      className="gap-8"
    >
      <TabsList variant="line" className="w-full justify-start gap-6 overflow-x-auto overflow-y-hidden border-b p-0">
        {tabs.map((t) => (
          <TabsTrigger key={t.id} value={t.id} className="flex-none px-0.5 after:bottom-0!">
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map((t) => (
        <TabsContent key={t.id} value={t.id}>
          {t.content}
        </TabsContent>
      ))}
    </Tabs>
  )
}
