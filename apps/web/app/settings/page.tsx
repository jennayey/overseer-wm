import Link from "next/link"
import { dbConfigured } from "@overseer/db"
import { summarizeSettings, type SettingSummary } from "@overseer/settings"
import { SuiteHeader } from "@overseer/ui/suite-header"
import { Button } from "@overseer/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@overseer/ui/card"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"

export const metadata = { title: "Settings · Overseer" }

const SOURCE: Record<SettingSummary["source"], string> = {
  saved: "Saved here",
  env: "From an environment variable",
  none: "Not set",
}

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const params = await searchParams
  let settings: SettingSummary[] = []
  let problem = ""
  if (!dbConfigured()) problem = "No database is connected yet. Add Supabase in Vercel under Storage."
  else {
    try {
      settings = await summarizeSettings()
    } catch (err) {
      console.error(err)
      problem = "The database did not answer. Try again in a minute."
    }
  }
  if (params.error === "db") problem = "That setting was not saved because the database did not answer."

  return (
    <>
      <SuiteHeader current="home">
        <Link href="/settings" className="font-medium text-foreground">
          Settings
        </Link>
      </SuiteHeader>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Global settings</h1>
        <p className="mt-1 text-muted-foreground">
          Keys here are shared by Seekr and Supertool. They stay on the server; this page only shows the last 4
          characters.
        </p>
        {problem ? (
          <p role="alert" className="mt-6 rounded-md border px-4 py-3 text-sm font-medium">
            {problem}
          </p>
        ) : null}
        <div className="mt-8 grid gap-4">
          {settings.map((s) => (
            <Card key={s.key}>
              <CardHeader>
                <CardTitle>{s.label}</CardTitle>
                <CardDescription>
                  {SOURCE[s.source]}
                  {s.hint ? ` · ends in ${s.hint}` : ""}
                  {params.saved === s.key ? " · Saved" : ""}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form action="/api/settings" method="post" className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="key" value={s.key} />
                  <div className="grid min-w-64 flex-1 gap-2">
                    <Label htmlFor={s.key}>New value</Label>
                    <Input id={s.key} name="value" type="password" autoComplete="off" required />
                  </div>
                  <Button type="submit">Save</Button>
                </form>
                {s.source === "saved" ? (
                  <form action="/api/settings" method="post" className="mt-3">
                    <input type="hidden" name="key" value={s.key} />
                    <input type="hidden" name="clear" value="1" />
                    <Button type="submit" variant="outline" size="sm">
                      Remove saved key
                    </Button>
                  </form>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </>
  )
}
