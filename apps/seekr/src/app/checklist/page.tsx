"use client"

import { SiteHeader } from "@/components/site-header"
import { Button } from "@overseer/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@overseer/ui/card"
import { Checkbox } from "@overseer/ui/checkbox"
import { CHECK_GROUPS } from "@/lib/checklist"
import { useChecklist } from "@/lib/use-checklist"

/** The team checklist: which checks every Seekr scan runs. All are on by default. */
export default function ChecklistPage() {
  const { disabled, save, shared, loading, error } = useChecklist()
  const off = new Set(disabled)
  const toggle = (id: string) => save(off.has(id) ? disabled.filter((d) => d !== id) : [...disabled, id])

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Checklist</h1>
            <p className="text-sm text-muted-foreground">
              {shared === false
                ? "Choose what every scan checks. No database is connected, so this is saved in this browser only."
                : "Choose what every scan checks. This is shared by the whole team."}
            </p>
          </div>
          <Button variant="outline" size="sm" disabled={loading || disabled.length === 0} onClick={() => save([])}>
            Turn everything on
          </Button>
        </div>
        {error && <p className="text-sm font-medium">{error}</p>}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {CHECK_GROUPS.length - off.size} of {CHECK_GROUPS.length} checks on
            </CardTitle>
            <CardDescription>Turning a check off hides its results from new scans. Saved scans keep what they found.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-1">
            {CHECK_GROUPS.map((g) => (
              <label
                key={g.id}
                className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2.5 hover:bg-muted/50"
              >
                <Checkbox
                  checked={!off.has(g.id)}
                  disabled={loading}
                  onCheckedChange={() => toggle(g.id)}
                  className="mt-0.5"
                />
                <span className="grid gap-0.5">
                  <span className="text-sm font-medium">{g.label}</span>
                  <span className="text-sm text-muted-foreground">{g.description}</span>
                </span>
              </label>
            ))}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
