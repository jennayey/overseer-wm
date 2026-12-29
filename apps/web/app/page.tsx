import { Card, CardDescription, CardHeader, CardTitle } from "@overseer/ui/card"
import { Header } from "./header"

const APPS = [
  { href: "/seekr", name: "Seekr", text: "QA the finished site before handoff: links, spelling, accessibility, SEO." },
  { href: "/dashboard", name: "Dashboard", text: "Projects, prospects, tasks, briefs and Drive folders." },
  { href: "/supertool", name: "Supertool", text: "Audit a prospect's site and write the proposal." },
]

export default function Home() {
  return (
    <>
      <Header />
      <main className="w-full flex-1 px-4 py-8 sm:px-8">
        <h1 className="text-xl font-semibold tracking-tight">Pick a tool</h1>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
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
