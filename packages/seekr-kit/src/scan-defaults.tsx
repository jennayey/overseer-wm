"use client"

import { useState } from "react"
import { ListToolbar } from "@overseer/reports/list-toolbar"
import { matchesSearch } from "@overseer/reports/selection"
import { Button } from "@overseer/ui/button"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { Select } from "@overseer/ui/select"
import { Switch } from "@overseer/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import { CHECK_GROUPS, normalizeMaxPages } from "./checklist.ts"
import { useScanDefaults } from "./use-scan-defaults.ts"

/** What every new Seekr scan does, unless someone changes it for that one scan. */
export function ScanDefaultsTab() {
  const { defaults, save, shared, loading, error } = useScanDefaults()
  const [search, setSearch] = useState("")
  const [state, setState] = useState("")
  const [pages, setPages] = useState<string | null>(null)
  const isOn = (id: string) => !defaults.disabled.includes(id)
  const rows = CHECK_GROUPS.filter((g) => (!state || (state === "on") === isOn(g.id)) && matchesSearch(g, search, (x) => [x.label, x.description]))

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <p className="text-sm text-muted-foreground">
        {shared === false
          ? "Every new scan starts with these. No database is connected, so they are saved in this browser only."
          : "Every new scan starts with these. They are shared by the whole team and save right away."}
      </p>
      {error && <p role="alert" className="text-sm font-medium">{error}</p>}
      <div className="flex flex-wrap items-end gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="default-mode">What to scan</Label>
          <Select id="default-mode" value={defaults.mode} disabled={loading} onChange={(e) => save({ mode: e.target.value as "single" | "crawl" })} className="w-56">
            <option value="single">Single page</option>
            <option value="crawl">Full crawl of the site</option>
          </Select>
        </div>
        {defaults.mode === "crawl" && (
          <div className="grid gap-1.5">
            <Label htmlFor="default-pages">Most pages per site</Label>
            <Input
              id="default-pages"
              type="number"
              min={1}
              max={200}
              value={pages ?? defaults.maxPages}
              onChange={(e) => setPages(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              onBlur={() => {
                if (pages !== null) save({ maxPages: normalizeMaxPages(pages) })
                setPages(null)
              }}
              className="w-36"
            />
          </div>
        )}
      </div>
      <ListToolbar
        search={search}
        onSearch={setSearch}
        placeholder="Search Checks"
        filters={[{ id: "state", label: "State", value: state, options: [["on", "On"], ["off", "Off"]] }]}
        onFilter={(_, v) => setState(v)}
        onReset={() => setState("")}
      >
        <Button variant="outline" size="sm" disabled={loading || !defaults.disabled.length} onClick={() => save({ disabled: [] })}>
          Turn everything on
        </Button>
      </ListToolbar>
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-3">Check</TableHead>
              <TableHead>What it looks for</TableHead>
              <TableHead className="pr-3 text-right">On</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((g) => (
              <TableRow key={g.id}>
                <TableCell className="pl-3 font-medium whitespace-normal">
                  <label htmlFor={`default-${g.id}`}>{g.label}</label>
                </TableCell>
                <TableCell className="min-w-56 whitespace-normal text-muted-foreground">{g.description}</TableCell>
                <TableCell className="pr-3 text-right">
                  <Switch
                    id={`default-${g.id}`}
                    checked={isOn(g.id)}
                    disabled={loading}
                    onCheckedChange={(on) => save({ disabled: on ? defaults.disabled.filter((d) => d !== g.id) : [...defaults.disabled, g.id] })}
                    className="align-middle"
                  />
                </TableCell>
              </TableRow>
            ))}
            {!rows.length && (
              <TableRow>
                <TableCell colSpan={3} className="py-10 text-center text-muted-foreground">
                  No check matches this search.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <p className="text-sm text-muted-foreground">Turning a check off hides its results from new scans. Saved scans keep what they found.</p>
    </div>
  )
}
