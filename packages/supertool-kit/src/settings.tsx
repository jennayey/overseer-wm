"use client"

import { type ReactNode, useCallback, useEffect, useState } from "react"
import { GlobalSettings } from "@overseer/settings/api-keys"
import { Button } from "@overseer/ui/button"
import { SettingsTabs } from "@overseer/ui/settings-tabs"
import { apiUrl } from "./base-path.ts"
import { CaseLibrary } from "./case-library.tsx"
import type { ChecklistItem, Industry } from "./checklist.ts"
import { Industries, SharedChecklist } from "./checklist-settings.tsx"
import { call } from "./client.ts"
import { PartnerList } from "./partner-list.tsx"
import type { CaseStudy, Partner } from "./proposals/types.ts"

/** What GET /api/settings answers with. */
export interface SupertoolSettingsData {
  checklist: ChecklistItem[]
  industries: Industry[]
  partners: Partner[]
  cases: CaseStudy[]
}

/**
 * Supertool's settings. The home app's settings page shows them too (`embedded`), without the Global
 * tab, because that page already has the shared keys.
 */
export function SupertoolSettings({ initial, data: first = null, embedded = false }: { initial?: string | null; data?: SupertoolSettingsData | null; embedded?: boolean }) {
  const [data, setData] = useState(first)
  const [problem, setProblem] = useState("")
  const load = useCallback(async () => {
    try {
      setData(await call<SupertoolSettingsData>("/api/settings"))
      setProblem("")
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "The settings could not be loaded.")
    }
  }, [])
  useEffect(() => {
    if (!first) void load()
  }, [first, load])

  const tab = (text: ReactNode, show: (d: SupertoolSettingsData) => ReactNode) => (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <p className="text-sm text-muted-foreground">{text}</p>
      {problem && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm">
          {problem}
          <Button variant="outline" size="sm" onClick={load}>
            Try again
          </Button>
        </div>
      )}
      {data ? show(data) : !problem && <p className="text-sm text-muted-foreground">Loading…</p>}
    </div>
  )
  return (
    <SettingsTabs
      initial={initial}
      nested={embedded}
      tabs={[
        {
          id: "checklist",
          label: "Checklist",
          content: tab(
            <>
              What every scan checks. An industry adds its own checks on top.{" "}
              <a href={apiUrl("/import")} className="underline underline-offset-4 hover:text-foreground">
                Import old data
              </a>
            </>,
            (d) => <SharedChecklist items={d.checklist} onSaved={load} />,
          ),
        },
        {
          id: "industries",
          label: "Industries",
          content: tab("Extra checks, and what the AI should know, for one kind of business.", (d) => <Industries industries={d.industries} onSaved={load} />),
        },
        { id: "partners", label: "Partners", content: tab("The agency a proposal is sent by: its logo and colors.", (d) => <PartnerList partners={d.partners} onSaved={load} />) },
        {
          id: "cases",
          label: "Case studies",
          content: tab("The library proposals pick from. A proposal keeps its own copy, so changes here don't touch proposals already made.", (d) => <CaseLibrary cases={d.cases} onSaved={load} />),
        },
        ...(embedded ? [] : [{ id: "global", label: "Global", content: <GlobalSettings /> }]),
      ]}
    />
  )
}
