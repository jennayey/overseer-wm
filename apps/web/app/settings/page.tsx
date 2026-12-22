import Link from "next/link"
import { dbConfigured } from "@overseer/db"
import { summarizeSettings, type SettingSummary } from "@overseer/settings"
import { listTeammates } from "@overseer/settings/team"
import type { Teammate } from "@overseer/settings/teammate"
import { SuiteHeader } from "@overseer/ui/suite-header"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@overseer/ui/tabs"
import { ApiTab } from "./api-tab"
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
      <SuiteHeader current="home">
        <Link href="/settings" className="font-medium text-foreground">
          Settings
        </Link>
      </SuiteHeader>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Global settings</h1>
        {data ? (
          <Tabs defaultValue="api" className="mt-6 gap-8">
            <TabsList variant="line" className="w-full justify-start gap-6 border-b p-0">
              <TabsTrigger value="api" className="flex-none px-0.5 after:bottom-[-1px]!">
                API
              </TabsTrigger>
              <TabsTrigger value="team" className="flex-none px-0.5 after:bottom-[-1px]!">
                Team
              </TabsTrigger>
            </TabsList>
            <TabsContent value="api">
              <ApiTab initial={data.settings} />
            </TabsContent>
            <TabsContent value="team">
              <TeamTab initial={data.team} />
            </TabsContent>
          </Tabs>
        ) : (
          <p role="alert" className="mt-6 rounded-md border px-4 py-3 text-sm font-medium">
            {problem}
          </p>
        )}
      </main>
    </>
  )
}
