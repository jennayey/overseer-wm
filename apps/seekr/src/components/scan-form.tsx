"use client"

import { useState } from "react"
import type { Project } from "@overseer/projects/client"
import { ProjectPicker } from "@overseer/projects/project-picker"
import { useProjects } from "@overseer/projects/use-scan-project"
import { ScanComposer } from "@overseer/reports/scan-composer"
import { ScanSettings, SettingRow, type ScanSwitch } from "@overseer/reports/scan-settings"
import { readUrls } from "@overseer/reports/urls"
import { Input } from "@overseer/ui/input"
import { Switch } from "@overseer/ui/switch"
import { type CheckGroup, CHECK_GROUPS, normalizeMaxPages } from "@overseer/seekr-kit/checklist.ts"
import { loadIgnoreWords, loadSpellLists } from "@overseer/seekr-kit/ignore-words.ts"
import type { ScanOptions } from "@/lib/types"
import { useScanDefaults } from "@overseer/seekr-kit/use-scan-defaults.ts"

const MAX_BATCH = 25

/** The bigger tools a scan runs. Every other check group is a line on the Checklist tab. */
const MODULES = new Set(["pagespeed", "vision", "accessibility", "spelling", "style"])

/** What someone changed for this one scan. Anything not here follows the team's defaults. */
interface Changes {
  mode?: "single" | "crawl"
  maxPages?: string
  checks: Record<string, boolean>
}
const NONE: Changes = { checks: {} }

export function ScanForm({
  onStart,
  onStartBatch,
  disabled,
}: {
  onStart: (options: ScanOptions, project?: Pick<Project, "id" | "name" | "client">) => void
  onStartBatch: (urls: string[], options: Omit<ScanOptions, "url">) => void
  disabled?: boolean
}) {
  const [text, setText] = useState("")
  const [open, setOpen] = useState(false)
  const [changes, setChanges] = useState<Changes>(NONE)
  const [projectId, setProjectId] = useState("")
  const { projects, error: projectsError } = useProjects()
  const { defaults, loading } = useScanDefaults()
  const { valid, invalid } = readUrls(text)

  const usual = (id: string) => !defaults.disabled.includes(id)
  const isOn = (g: CheckGroup) => changes.checks[g.id] ?? usual(g.id)
  const mode = changes.mode ?? defaults.mode
  const maxPages = changes.maxPages === undefined ? defaults.maxPages : normalizeMaxPages(changes.maxPages)
  const custom = mode !== defaults.mode || (mode === "crawl" && maxPages !== defaults.maxPages) || CHECK_GROUPS.some((g) => isOn(g) !== usual(g.id))
  // Several websites are connected afterwards, each from its own report.
  const several = valid.length > 1
  const project = several ? undefined : projects?.find((p) => p.id === projectId)
  const row = (g: CheckGroup): ScanSwitch => ({ id: g.id, label: g.label, description: g.description, on: isOn(g) })

  const start = () => {
    const options = {
      mode,
      maxPages,
      ignoreWords: loadIgnoreWords(),
      spellLists: loadSpellLists(),
      disabledChecks: CHECK_GROUPS.filter((g) => !isOn(g)).map((g) => g.id),
    }
    if (valid.length > 1) onStartBatch(valid.slice(0, MAX_BATCH), options)
    else onStart({ url: valid[0], ...options }, project)
  }

  return (
    <>
      <ScanComposer
        title="It&rsquo;s time to QA"
        text={text}
        onText={setText}
        custom={custom}
        onReset={() => setChanges(NONE)}
        onSettings={() => setOpen(true)}
        busy={disabled}
        canStart={!loading && valid.length > 0}
        onStart={start}
        controls={projects && !several && <ProjectPicker projects={projects} value={projectId} onChange={setProjectId} />}
        status={
          !disabled && (text.trim() || projectsError) ? (
            <>
              {projectsError && `Projects could not be loaded. ${projectsError} You can still scan. `}
              {text.trim() && (
                <>
              {valid.length} {valid.length === 1 ? "website" : "websites"} ready to scan
              {valid.length > MAX_BATCH ? `; only the first ${MAX_BATCH} will be scanned` : ""}.
              {invalid.length > 0 && ` Not recognized: ${invalid.slice(0, 5).join(", ")}${invalid.length > 5 ? "…" : ""}.`}
              {valid.length > 1 && " Each gets its own report, one after another. Connect each one to its project from its report. Keep this tab open; it can stay in the background."}
                </>
              )}
            </>
          ) : null
        }
      />
      <ScanSettings
        open={open}
        onOpenChange={setOpen}
        modules={CHECK_GROUPS.filter((g) => MODULES.has(g.id)).map(row)}
        checklist={CHECK_GROUPS.filter((g) => !MODULES.has(g.id)).map(row)}
        onToggle={(_, id, on) => setChanges((c) => ({ ...c, checks: { ...c.checks, [id]: on } }))}
        extra={
          <>
            <SettingRow label="Scan the whole site" description="Off scans only the page you paste." htmlFor="scan-crawl">
              <Switch id="scan-crawl" aria-describedby="scan-crawl-text" checked={mode === "crawl"} onCheckedChange={(on) => setChanges((c) => ({ ...c, mode: on ? "crawl" : "single" }))} />
            </SettingRow>
            {mode === "crawl" && (
              <SettingRow label="Most pages per site" description="1 to 200" htmlFor="scan-pages">
                <Input
                  id="scan-pages"
                  type="number"
                  min={1}
                  max={200}
                  value={changes.maxPages ?? defaults.maxPages}
                  onChange={(e) => setChanges((c) => ({ ...c, maxPages: e.target.value }))}
                  className="h-8 w-20"
                />
              </SettingRow>
            )}
          </>
        }
      />
    </>
  )
}
