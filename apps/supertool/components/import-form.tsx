"use client"

import { useState } from "react"
import Link from "next/link"
import { ScanProgress } from "@overseer/reports/scan-progress"
import { Button } from "@overseer/ui/button"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { call } from "@overseer/supertool-kit/client.ts"
import { chunkRows, IMPORT_FORMAT, IMPORT_LABELS, IMPORT_TABLES, type ImportFile, type ImportTable } from "@/lib/import"

type Result = { table: ImportTable; added: number; skipped: number }

export function ImportForm({ existing }: { existing: number }) {
  const [file, setFile] = useState<ImportFile | null>(null)
  const [error, setError] = useState("")
  const [progress, setProgress] = useState<{ label: string; done: number; total: number } | null>(null)
  const [results, setResults] = useState<Result[] | null>(null)

  async function read(f: File | undefined) {
    setError("")
    setResults(null)
    setFile(null)
    if (!f) return
    try {
      const json = JSON.parse(await f.text()) as ImportFile
      if (json.format !== IMPORT_FORMAT || !json.tables) throw new Error()
      setFile(json)
    } catch {
      setError("This is not a Supertool import file.")
    }
  }

  async function run() {
    if (!file) return
    setError("")
    const jobs = IMPORT_TABLES.flatMap((table) => chunkRows(file.tables[table] ?? []).map((rows) => ({ table, rows })))
    const totals = new Map<ImportTable, Result>()
    try {
      for (const [i, job] of jobs.entries()) {
        setProgress({ label: `Importing ${IMPORT_LABELS[job.table].toLowerCase()}`, done: i, total: jobs.length })
        const r = await call<{ added: number; skipped: number }>("/api/import", { body: job })
        const t = totals.get(job.table) ?? { table: job.table, added: 0, skipped: 0 }
        totals.set(job.table, { ...t, added: t.added + r.added, skipped: t.skipped + r.skipped })
      }
      setResults([...totals.values()])
    } catch (err) {
      setError(`${(err as Error).message} Nothing is lost: run the import again and it carries on with what is missing.`)
    }
    setProgress(null)
  }

  return (
    <div className="grid max-w-2xl gap-6">
      {existing > 0 && !results && <p className="rounded-lg border bg-card px-4 py-3 text-sm">There are already {existing} audits here. The import only adds what is missing and never changes what is there.</p>}
      <div className="grid gap-2">
        <Label htmlFor="file">Import file</Label>
        <Input id="file" type="file" accept=".json,application/json" onChange={(e) => read(e.target.files?.[0])} disabled={!!progress} />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {file && !results && (
        <>
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {IMPORT_TABLES.filter((t) => file.tables[t]?.length).map((t) => (
              <li key={t} className="flex justify-between px-4 py-2">
                <span>{IMPORT_LABELS[t]}</span>
                <span className="tabular-nums">{file.tables[t]!.length}</span>
              </li>
            ))}
          </ul>
          {progress ? <ScanProgress label={progress.label} done={progress.done} total={progress.total} current="Keep this tab open." /> : <Button onClick={run} className="justify-self-start">Import</Button>}
        </>
      )}
      {results && (
        <div className="grid gap-4">
          <p className="font-medium">Import finished.</p>
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {results.map((r) => (
              <li key={r.table} className="flex justify-between px-4 py-2">
                <span>{IMPORT_LABELS[r.table]}</span>
                <span className="tabular-nums">
                  {r.added} added{r.skipped > 0 && `, ${r.skipped} already here`}
                </span>
              </li>
            ))}
          </ul>
          <Button asChild className="justify-self-start">
            <Link href="/">See your scans</Link>
          </Button>
        </div>
      )}
    </div>
  )
}
