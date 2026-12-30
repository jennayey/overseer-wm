"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { addQa, fetchQa, type QaTask, setPlatform } from "@overseer/projects/client"
import { foundPlatform } from "@overseer/projects/platform"
import { type ScanProject, useScanProject } from "@overseer/projects/use-scan-project"
import { apiUrl, BASE_PATH } from "@overseer/seekr-kit/base-path.ts"
import { driveFiles } from "@/lib/drive-files"
import { type Problem, problemKey, tasksByProblem } from "@/lib/qa"
import { siteOf } from "@/lib/saved-scans"
import type { IssueStatus, Report, ReportIssue } from "@/lib/types"

/** Trello cards are made one by one, so tasks go in small groups to stay within time limits. */
const GROUP = 20

export interface ProjectPanelState {
  scan: ScanProject
  /** Null until the connected project's tasks are known. */
  tasks: Map<string, QaTask> | null
  tasksError: string
  taskOf: (issue: ReportIssue) => QaTask | undefined
  /** Adds the picked problems to the project's QA list. Returns how many, and a Trello problem if there was one. */
  add: (problems: Problem[], trello: boolean) => Promise<{ added: number; trelloError: string }>
}

/** Everything a Seekr report knows about its dashboard project. */
export function useProjectPanel(report: Report, enabled: boolean, onStatuses: (s: IssueStatus[]) => void): ProjectPanelState {
  const site = siteOf(report.options.url)
  const scan = useScanProject({ tool: "seekr", scanId: report.id, url: report.options.url, site, enabled, files: () => driveFiles(report) })
  const projectId = scan.linked?.id
  const [loaded, setLoaded] = useState<{ projectId: string; tasks: QaTask[] } | null>(null)
  const [tasksError, setTasksError] = useState("")

  useEffect(() => {
    if (!projectId) return
    let gone = false
    fetchQa(projectId).then(
      (r) => {
        if (gone) return
        setLoaded({ projectId, tasks: r.tasks })
        setTasksError("")
      },
      (err: Error) => !gone && setTasksError(err.message),
    )
    return () => {
      gone = true
    }
  }, [projectId])

  const tasks = useMemo(() => (loaded && loaded.projectId === projectId ? tasksByProblem(loaded.tasks, site) : null), [loaded, projectId, site])

  // Done tasks show as Marked fixed in the fix tracker.
  useEffect(() => {
    if (!tasks?.size) return
    let gone = false
    fetch(apiUrl("/api/status"), {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ scanId: report.id, tasks: [...tasks].map(([key, t]) => ({ key, done: t.done, doneAt: t.doneAt })) }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || `Task status could not be read (${res.status}).`)
        if (!gone) onStatuses(data.statuses)
      })
      .catch((err: Error) => !gone && setTasksError(err.message))
    return () => {
      gone = true
    }
  }, [tasks, report.id, onStatuses])

  // An empty platform on a website project is filled in from the scan. A set one is never changed here.
  const { project, update } = scan
  const found = foundPlatform(report.site?.platforms)
  const filled = useRef("")
  useEffect(() => {
    if (!project || project.platform || !found || !project.services.includes("Website") || filled.current === project.id) return
    filled.current = project.id
    setPlatform(project.id, found.choice).then(
      () => update({ platform: found.choice }),
      () => {},
    )
  }, [project, found, update])

  const add = async (problems: Problem[], trello: boolean) => {
    if (!projectId) return { added: 0, trelloError: "" }
    let added = 0
    let trelloError = ""
    for (let i = 0; i < problems.length; i += GROUP) {
      const r = await addQa(projectId, {
        site,
        link: `${window.location.origin}${BASE_PATH}/scans/${encodeURIComponent(report.id)}`,
        scannedAt: report.finishedAt,
        trello,
        items: problems.slice(i, i + GROUP).map(({ key, name }) => ({ key, name })),
      })
      added += r.added
      trelloError ||= r.trelloError ?? ""
      setLoaded({ projectId, tasks: r.tasks })
    }
    return { added, trelloError }
  }
  const taskOf = useCallback((issue: ReportIssue) => tasks?.get(problemKey(issue)), [tasks])
  return { scan, tasks, tasksError, taskOf, add }
}
