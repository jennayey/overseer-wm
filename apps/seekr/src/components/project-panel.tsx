"use client"

import { useState } from "react"
import { addScanNote, fullName, type QaTask, projectPage, setPlatform } from "@overseer/projects/client"
import { foundPlatform, switchNote } from "@overseer/projects/platform"
import { Banner, ProjectBar } from "@overseer/projects/project-bar"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { Checkbox } from "@overseer/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@overseer/ui/dialog"
import { toast } from "@overseer/ui/sonner"
import type { TrackerState } from "@/lib/fix-tracker"
import type { ProjectPanelState } from "@/lib/project-panel"
import { isAdded, type Problem, problemTypes } from "@/lib/qa"
import type { Report, ReportIssue } from "@/lib/types"

const types = (n: number) => `${n} problem ${n === 1 ? "type" : "types"}`

/** The project line of a report, with the questions that go with it. */
export function ProjectPanel({ report, panel, issues, stateOf }: { report: Report; panel: ProjectPanelState; issues: ReportIssue[]; stateOf: (i: ReportIssue) => TrackerState }) {
  const { scan, tasks } = panel
  const { suggestion, project } = scan
  const [later, setLater] = useState(false)
  const [open, setOpen] = useState(false)

  // Fixed and ignored issues don't need a task.
  const left = problemTypes(issues.filter((i) => ["open", "still_broken"].includes(stateOf(i)))).filter((p) => !isAdded(tasks?.get(p.key), report.finishedAt))
  const mustFix = left.filter((p) => p.level === "issue").length
  const name = scan.linked?.name ?? ""
  const others = Boolean(suggestion?.client) && scan.projects?.some((p) => p.id !== suggestion?.id && p.client === suggestion?.client && p.status !== "done")

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <ProjectBar scan={scan} canSave />
      {panel.tasksError && scan.linked && <p role="alert" className="text-sm text-destructive">Task status could not be loaded. {panel.tasksError}</p>}

      {suggestion && (
        <Banner
          title={`Is this ${fullName(suggestion)} in Clients and Projects?`}
          actions={
            <>
              <Button size="sm" disabled={scan.busy} onClick={() => scan.connect(suggestion.id)}>
                Connect
              </Button>
              <Button size="sm" variant="outline" disabled={scan.busy} onClick={scan.dismissMatch}>
                Dismiss
              </Button>
            </>
          }
        >
          {suggestion.status === "prospect" ? "Prospect" : "Project"}
          {suggestion.website && ` · ${suggestion.website}`}. Connecting saves this report&rsquo;s files to its Drive folder.
          {others && " If it is for another project of theirs, pick that one above."}
        </Banner>
      )}

      {project && <PlatformBanner report={report} panel={panel} />}

      {tasks && mustFix > 0 && !later && (
        <Banner
          title={`Add issues to ${name}?`}
          actions={
            <>
              <Button size="sm" onClick={() => setOpen(true)}>
                Choose issues
              </Button>
              <Button size="sm" variant="outline" onClick={() => setLater(true)}>
                Not now
              </Button>
            </>
          }
        >
          {types(mustFix)}
          {left.length > mustFix && ` and ${left.length - mustFix} ${left.length - mustFix === 1 ? "warning" : "warnings"}`} not on its QA list yet.
        </Banner>
      )}
      {open && <AddIssues name={name} problems={left} add={panel.add} onClose={() => setOpen(false)} />}
    </div>
  )
}

/** Shown when the finished site runs on another platform than the project says. */
function PlatformBanner({ report, panel }: { report: Report; panel: ProjectPanelState }) {
  const { scan } = panel
  const project = scan.project!
  const [busy, setBusy] = useState(false)
  const found = foundPlatform(report.site?.platforms)
  if (!found || !project.platform || !project.services.includes("Website") || found.choice === project.platform || scan.seenPlatforms.includes(found.name)) return null
  const name = fullName(project)
  const note = switchNote(found.name, project.platform)
  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true)
    try {
      await work()
      toast.success(done)
    } catch (err) {
      toast.error((err as Error).message)
    }
    setBusy(false)
  }
  return (
    <Banner
      title={`This site runs on ${found.name}, but ${name} is set to ${project.platform}.`}
      actions={
        <>
          <Button
            size="sm"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await setPlatform(project.id, found.choice)
                scan.update({ platform: found.choice })
              }, `${name} is now set to ${found.choice}.`)
            }
          >
            Change to {found.choice}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() =>
              run(async () => {
                scan.update(await addScanNote(project.id, note).then((p) => ({ scanNotes: p.scanNotes })))
                await scan.dismissPlatform(found.name)
              }, "Note added to the project.")
            }
          >
            Dismiss and add note
          </Button>
          <Button size="sm" variant="outline" disabled={busy || scan.busy} onClick={() => scan.dismissPlatform(found.name)}>
            Dismiss
          </Button>
        </>
      }
    >
      The note would say &ldquo;{note}&rdquo; with today&rsquo;s date.
    </Banner>
  )
}

function AddIssues({ name, problems, add, onClose }: { name: string; problems: Problem[]; add: ProjectPanelState["add"]; onClose: () => void }) {
  // Kept as it was when the window opened, so rows don't move while tasks are being added.
  const [list] = useState(problems)
  const [picked, setPicked] = useState(() => new Set(problems.filter((p) => p.level === "issue").map((p) => p.key)))
  const [trello, setTrello] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const toggle = (key: string, on: boolean) =>
    setPicked((s) => {
      const next = new Set(s)
      if (on) next.add(key)
      else next.delete(key)
      return next
    })
  const submit = async () => {
    setBusy(true)
    setError("")
    try {
      const { added, trelloError } = await add(list.filter((p) => picked.has(p.key)), trello)
      toast.success(added ? `Added ${added} ${added === 1 ? "task" : "tasks"} to the QA list of ${name}.` : "These were already on the QA list.")
      if (trelloError) toast.error("Some tasks aren't on Trello yet", { description: `${trelloError} You can add them from Clients and Projects.` })
      onClose()
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent>
        <DialogTitle>Add issues to {name}</DialogTitle>
        <DialogDescription>Each problem type becomes one task in the QA list, with a link to this report.</DialogDescription>
        <ul className="max-h-[50dvh] divide-y overflow-y-auto rounded-md border bg-card">
          {list.map((p) => (
            <li key={p.key}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                <Checkbox checked={picked.has(p.key)} disabled={busy} onCheckedChange={(v) => toggle(p.key, v === true)} />
                <span className="min-w-0 flex-1 wrap-anywhere">{p.name}</span>
                <Badge variant={p.level === "issue" ? "default" : "outline"}>{p.level === "issue" ? "Issue" : "Warning"}</Badge>
              </label>
            </li>
          ))}
        </ul>
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <Checkbox checked={trello} disabled={busy} onCheckedChange={(v) => setTrello(v === true)} />
          Also add to Trello
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy || !picked.size} onClick={submit}>
            {busy ? "Adding…" : `Add ${picked.size} ${picked.size === 1 ? "task" : "tasks"}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

const inTrello = (t: QaTask) => (t.trello?.state === "open" && t.trello.list ? ` · ${t.trello.list}` : "")

/** On a problem's row: its QA task is open or done, and its Trello list. */
export function TaskBadge({ task }: { task: QaTask | undefined }) {
  if (!task) return null
  return (
    <Badge variant="secondary" className="font-normal">
      Task {task.done ? "done" : "open"}
      {inTrello(task)}
    </Badge>
  )
}

export function TaskLine({ task, projectId }: { task: QaTask | undefined; projectId: string | undefined }) {
  if (!task || !projectId) return null
  return (
    <p className="mb-3 flex flex-wrap gap-x-4 text-sm [&_a]:underline [&_a]:underline-offset-4">
      <a href={projectPage(projectId)}>Open task in Clients and Projects</a>
      {task.trello?.url && (
        <a href={task.trello.url} target="_blank" rel="noreferrer">
          Open in Trello
        </a>
      )}
    </p>
  )
}
