"use client"

import { type ReactNode, useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs"

/**
 * The tabs of a settings page. The open tab is kept in the address (?tab=), so it can be linked to.
 * Nested tabs sit inside another tab: they look lighter and are kept as ?section=.
 */
export function SettingsTabs({
  tabs,
  initial,
  onChange,
  nested = false,
}: {
  tabs: { id: string; label: string; content: ReactNode }[]
  initial?: string | null
  onChange?: (tab: string) => void
  nested?: boolean
}) {
  const [tab, setTab] = useState(tabs.some((t) => t.id === initial) ? initial! : tabs[0].id)
  // A tab that was opened stays in the page, so switching tabs never loses what someone typed.
  const [opened, setOpened] = useState([tab])
  return (
    <Tabs
      value={tab}
      onValueChange={(next) => {
        setTab(next)
        setOpened((o) => (o.includes(next) ? o : [...o, next]))
        onChange?.(next)
        const query = new URLSearchParams(nested ? window.location.search : "")
        query.set(nested ? "section" : "tab", next)
        window.history.replaceState(null, "", `?${query}`)
      }}
      className={nested ? "gap-6" : "gap-8"}
    >
      {nested ? (
        <TabsList className="max-w-full justify-start overflow-x-auto overflow-y-hidden">
          {tabs.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className="flex-none px-3">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      ) : (
        <TabsList variant="line" className="w-full justify-start gap-6 overflow-x-auto overflow-y-hidden border-b p-0">
          {tabs.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className="flex-none px-0.5 after:bottom-0!">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      )}
      {tabs.map((t) => (
        <TabsContent key={t.id} value={t.id} forceMount={opened.includes(t.id) || undefined} className="data-[state=inactive]:hidden">
          {t.content}
        </TabsContent>
      ))}
    </Tabs>
  )
}
