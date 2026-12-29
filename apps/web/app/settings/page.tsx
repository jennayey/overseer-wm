import { dbConfigured } from "@overseer/db"
import { summarizeSettings, type SettingSummary } from "@overseer/settings"
import { listTeammates } from "@overseer/settings/team"
import type { Teammate } from "@overseer/settings/teammate"
import { SettingsTabs } from "@overseer/ui/settings-tabs"
import { ApiKeys } from "@overseer/settings/api-keys"
import { Header } from "../header"
import { TeamTab } from "./team-tab"

export const metadata = { title: "Settings · Overseer" }
export const dynamic = "force-dynamic"

export default async function SettingsPage() {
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
    <>
      <Header />
      <main className="w-full flex-1 px-4 py-8 sm:px-8">
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        {data ? (
          <div className="mt-6">
            <SettingsTabs
              tabs={[
                { id: "api", label: "API", content: <ApiKeys initial={data.settings} /> },
                { id: "team", label: "Team", content: <TeamTab initial={data.team} /> },
              ]}
            />
          </div>
        ) : (
          <p role="alert" className="mt-6 rounded-md border px-4 py-3 text-sm font-medium">
            {problem}
          </p>
        )}
      </main>
    </>
  )
}
