import { SuiteHeader } from "@overseer/ui/suite-header"
import { Card, CardDescription, CardHeader, CardTitle } from "@overseer/ui/card"
import Link from "next/link"

const APPS = [
  { href: "/seekr", name: "Seekr", text: "QA the finished site before handoff: links, spelling, accessibility, SEO." },
  { href: "/dashboard", name: "Rover-Dashboard", text: "Projects, prospects, tasks, briefs and Drive folders." },
  { href: "/supertool", name: "Supertool", text: "Audit a prospect's site and write the proposal." },
]

export default function Home() {
  return (
    <>
      <SuiteHeader current="home">
        <Link href="/settings" className="text-muted-foreground transition-colors hover:text-foreground">
          Settings
        </Link>
      </SuiteHeader>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Overseer</h1>
        <p className="mt-1 text-muted-foreground">Pick a tool.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {APPS.map((app) => (
            // Each app is its own zone, so this is a plain link (full page load).
            <a key={app.href} href={app.href} className="group">
              <Card className="h-full transition-colors group-hover:bg-accent">
                <CardHeader>
                  <CardTitle>{app.name}</CardTitle>
                  <CardDescription>{app.text}</CardDescription>
                </CardHeader>
              </Card>
            </a>
          ))}
        </div>
      </main>
    </>
  )
}
