"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { saveLink } from "@overseer/projects/client"
import { ProjectPicker } from "@overseer/projects/project-picker"
import { useProjects } from "@overseer/projects/use-scan-project"
import { PickMenu } from "@overseer/reports/pick-menu"
import { ScanComposer } from "@overseer/reports/scan-composer"
import { ScanSettings, SettingRow } from "@overseer/reports/scan-settings"
import { readUrls } from "@overseer/reports/urls"
import { Input } from "@overseer/ui/input"
import { Select } from "@overseer/ui/select"
import { type ChecklistItem, hasNoCheck, type Industry, mergeChecklist } from "@overseer/supertool-kit/checklist.ts"
import { applyChecks, type CustomScan, FULL_SCAN, MODULES, realChanges } from "@/lib/audit/custom"
import { DEFAULT_PAGES, PAGE_LIMITS } from "@/lib/audit/pages"
import { attempt, call } from "@overseer/supertool-kit/client.ts"
import { useScans } from "./scan-provider"

type Named = { id: string; name: string }
const MAX = 500

export function NewAudit({ lists, partners, industries, checklist }: { lists: Named[]; partners: Named[]; industries: Pick<Industry, "id" | "name" | "items">[]; checklist: ChecklistItem[] }) {
  const router = useRouter()
  const scans = useScans()
  const [text, setText] = useState("")
  const [list, setList] = useState("")
  const [listName, setListName] = useState("")
  const [partner, setPartner] = useState("")
  const [industry, setIndustry] = useState("")
  const [projectId, setProjectId] = useState("")
  const { projects, error: projectsError } = useProjects()
  const [maxPages, setMaxPages] = useState(DEFAULT_PAGES)
  const [changes, setChanges] = useState<CustomScan>(FULL_SCAN)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const { valid, invalid } = readUrls(text)
  const items = mergeChecklist(checklist, industries.find((i) => i.id === industry)?.items ?? [])
  const custom: CustomScan = { off: changes.off, checks: realChanges(items, changes.checks) }
  const isCustom = maxPages !== DEFAULT_PAGES || custom.off.length > 0 || Object.keys(custom.checks).length > 0
  const newList = list === "new" ? listName.trim() : ""
  // Several websites are connected afterwards, each from its own report.
  const several = valid.length > 1
  const project = several ? undefined : projects?.find((p) => p.id === projectId)
  const listLabel = newList || lists.find((l) => l.id === list)?.name

  async function start() {
    setBusy(true)
    await attempt(async () => {
      const { ids } = await call<{ ids: string[] }>("/api/audits", {
        body: { urls: valid, listId: list === "new" ? null : list, listName: newList, partnerId: partner, industryId: industry },
      })
      // Connected before the scan starts, so the files are saved when it ends.
      if (project) await attempt(() => saveLink("supertool", ids[0], project))
      scans.start(ids.map((id, i) => ({ id, host: new URL(valid[i]).hostname })), { maxPages, custom })
      router.push(ids.length === 1 ? `/audits/${ids[0]}` : "/")
      router.refresh()
    })
    setBusy(false)
  }

  return (
    <>
      <ScanComposer
        title="It&rsquo;s audit time!"
        text={text}
        onText={setText}
        custom={isCustom}
        onReset={() => {
          setChanges(FULL_SCAN)
          setMaxPages(DEFAULT_PAGES)
        }}
        onSettings={() => setOpen(true)}
        busy={busy}
        canStart={valid.length > 0 && valid.length <= MAX}
        onStart={start}
        controls={
          <>
            <PickMenu
              placeholder="Select Channel Partner"
              label="Partners"
              none="No partner"
              value={partner}
              onChange={setPartner}
              options={partners}
              edit={(icon) => (
                <Link href="/settings?tab=partners">
                  {icon}
                  Edit Partners
                </Link>
              )}
            />
            <PickMenu
              placeholder="Select Industry"
              label="Industry"
              none="No industry"
              value={industry}
              onChange={setIndustry}
              options={industries}
              edit={(icon) => (
                <Link href="/settings?tab=industries">
                  {icon}
                  Edit Industries
                </Link>
              )}
            />
            {projects && !several && <ProjectPicker projects={projects} value={projectId} onChange={setProjectId} />}
          </>
        }
        status={
          text.trim() || listLabel || projectsError ? (
            <>
              {projectsError && `Projects could not be loaded. ${projectsError} You can still scan. `}
              {text.trim() && `${valid.length} website${valid.length === 1 ? "" : "s"} ready to scan. `}
              {valid.length > MAX && `Up to ${MAX} websites at once. `}
              {invalid.length > 0 && `Not recognized: ${invalid.slice(0, 5).join(", ")}${invalid.length > 5 ? "…" : ""}. `}
              {listLabel && `Saving to the list ${listLabel}. `}
              {several && "Connect each one to its project from its report. "}
              {valid.length > 0 && "Keep this tab open while it scans; you can use the rest of Audits and Proposals."}
            </>
          ) : null
        }
      />
      <ScanSettings
        open={open}
        onOpenChange={setOpen}
        modules={MODULES.map((m) => ({ ...m, on: !changes.off.includes(m.id) }))}
        checklist={applyChecks(items, changes.checks)
          .filter((i) => !hasNoCheck(i))
          .map((i) => ({ id: i.id, label: i.label, description: i.text, on: i.enabled }))}
        onToggle={(tab, id, on) =>
          setChanges((c) =>
            tab === "modules" ? { ...c, off: on ? c.off.filter((x) => x !== id) : [...c.off, id] } : { ...c, checks: { ...c.checks, [id]: on } },
          )
        }
        extra={
          <>
            <SettingRow label="Pages per website" htmlFor="scan-pages">
              <Select id="scan-pages" value={maxPages} onChange={(e) => setMaxPages(Number(e.target.value))} className="w-44 shrink-0">
                {PAGE_LIMITS.map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? "Home page only" : `Up to ${n}`}
                  </option>
                ))}
              </Select>
            </SettingRow>
            <SettingRow label="Save to a list" htmlFor="scan-list">
              <Select id="scan-list" value={list} onChange={(e) => setList(e.target.value)} className="w-44 shrink-0">
                <option value="">No list</option>
                <option value="new">New list</option>
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </SettingRow>
            {list === "new" && (
              <SettingRow label="Name of the new list" htmlFor="scan-list-name">
                <Input id="scan-list-name" value={listName} onChange={(e) => setListName(e.target.value)} className="w-44 shrink-0" />
              </SettingRow>
            )}
          </>
        }
      />
    </>
  )
}
