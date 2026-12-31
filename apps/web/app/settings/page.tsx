import { dbConfigured } from "@overseer/db"
import { summarizeSettings, type SettingSummary } from "@overseer/settings"
import { listTeammates } from "@overseer/settings/team"
import type { Teammate } from "@overseer/settings/teammate"
import { SettingsTabs } from "@overseer/ui/settings-tabs"
import { ApiKeys } from "@overseer/settings/api-keys"
import { Shell } from "../header"
import { TOOL_NAMES } from "@overseer/ui/tool-names"
import { DashboardTab, SeekrTab, SupertoolTab } from "./app-tabs"
import { TeamTab } from "./team-tab"

export const metadata = { title: "Settings · Dashboard" }
export const dynamic = "force-dynamic"

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { tab, section } = await searchParams
  const part = typeof section === "string" ? section : null
  let data: { settings: SettingSummary[]; team: Teammate[] } | null = null
  let problem = ""
  if (!dbConfigured()) problem = "No database is connected yet. Add Supabase in Vercel under Storage."
  else {
    try {
      const [settings, team] = await Promise.all([summarizeSettings(), listTeammates()])
      data = { settings, team: [...team] }
    } catch (err) {
      console.error(err)
      problem = "The database did not answer. Try again in a minute."
    }
  }

  return (
    <Shell>
      <main className="w-full flex-1 px-4 pt-4 pb-10">
        <h1 className="text-lg font-semibold tracking-tight">Settings</h1>
        <div className="mt-3">
          <SettingsTabs
            initial={typeof tab === "string" ? tab : null}
            tabs={[
              { id: "api", label: "API", content: data ? <ApiKeys initial={data.settings} /> : <Problem text={problem} /> },
              { id: "team", label: "Team", content: data ? <TeamTab initial={data.team} /> : <Problem text={problem} /> },
              { id: "seekr", label: TOOL_NAMES.seekr, content: <SeekrTab section={part} /> },
              { id: "supertool", label: TOOL_NAMES.supertool, content: <SupertoolTab section={part} /> },
              { id: "dashboard", label: TOOL_NAMES.dashboard, content: <DashboardTab section={part} /> },
            ]}
          />
        </div>
      </main>
    </Shell>
  )
}

const Problem = ({ text }: { text: string }) => (
  <p role="alert" className="rounded-md border bg-card px-4 py-3 text-sm font-medium">
    {text}
  </p>
)
