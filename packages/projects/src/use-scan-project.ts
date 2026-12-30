"use client"

import { useCallback, useEffect, useState } from "react"
import { createDriveFolder, dismiss, fetchLink, fetchProjects, fullName, type LinkInfo, type Project, removeLink, saveLink, type Tool } from "./client.ts"
import { findMatch, sameClientMatches } from "./match.ts"
import { type SaveJob, saveScanFiles, type ScanFile, useSaveJob } from "./save-files.ts"

/** The dashboard's projects and prospects, loaded once per screen. */
export function useProjects(enabled = true) {
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    if (!enabled) return
    let gone = false
    fetchProjects().then(
      (p) => !gone && setProjects(p),
      (err: Error) => !gone && setError(err.message),
    )
    return () => {
      gone = true
    }
  }, [enabled])
  /** Shows a change right away, such as a platform that was just set. */
  const update = useCallback((id: string, changes: Partial<Project>) => setProjects((list) => list?.map((p) => (p.id === id ? { ...p, ...changes } : p)) ?? null), [])
  return { projects, error, update }
}

export interface ScanProject {
  projects: Project[] | null
  /** The connected project. Only the id and name are known when the dashboard could not be read. */
  linked: { id: string; name: string } | null
  project: Project | null
  /** A project this site seems to belong to, while nothing is connected. */
  suggestion: Project | null
  seenPlatforms: string[]
  folderUrl: string
  job: SaveJob | undefined
  ready: boolean
  busy: boolean
  error: string
  connect: (id: string) => Promise<void>
  disconnect: () => Promise<void>
  save: () => Promise<void>
  dismissMatch: () => Promise<void>
  dismissPlatform: (name: string) => Promise<void>
  update: (changes: Partial<Project>) => void
}

/** One scan and the dashboard project it belongs to. */
export function useScanProject(opts: {
  tool: Tool
  scanId: string
  url: string
  site: string
  /** False while the scan is not in the shared history. */
  enabled: boolean
  /** The report's files and the name of their folder. Null while there is no report. */
  files: (() => { folder: string; files: ScanFile[] }) | null
}): ScanProject {
  const { tool, scanId, url, site, enabled, files } = opts
  const { projects, error: loadError, update: updateProject } = useProjects(enabled)
  const [info, setInfo] = useState<LinkInfo | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const lastJob = useSaveJob(tool, scanId)

  useEffect(() => {
    if (!enabled) return
    let gone = false
    fetchLink(tool, scanId, site).then(
      (i) => !gone && setInfo(i),
      (err: Error) => !gone && setError(err.message),
    )
    return () => {
      gone = true
    }
  }, [tool, scanId, site, enabled])

  const link = info?.link ?? null
  const project = projects?.find((p) => p.id === link?.projectId) ?? null
  const job = lastJob?.projectId === link?.projectId ? lastJob : undefined

  async function run(work: () => Promise<unknown>) {
    setBusy(true)
    setError("")
    try {
      await work()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.")
    }
    setBusy(false)
  }
  const saveTo = async (id: string) => {
    if (!files) return
    const f = files()
    await saveScanFiles(tool, scanId, id, f.folder, f.files)
  }

  return {
    projects,
    linked: link && { id: link.projectId, name: project ? fullName(project) : link.projectName },
    project,
    suggestion: info && !link && projects ? findMatch(url, projects, info.notMatches) : null,
    seenPlatforms: info?.seenPlatforms ?? [],
    folderUrl: job?.folderUrl || link?.folderUrl || "",
    job,
    ready: info !== null,
    busy,
    error: error || loadError,
    connect: (id) =>
      run(async () => {
        const p = projects?.find((x) => x.id === id)
        if (!p || p.id === link?.projectId) return
        await saveLink(tool, scanId, p)
        // Read again, because the dismissed platforms belong to the project.
        setInfo(await fetchLink(tool, scanId, site))
        if (p.driveFolderUrl) void saveTo(p.id)
      }),
    disconnect: () =>
      run(async () => {
        await removeLink(tool, scanId)
        setInfo(await fetchLink(tool, scanId, site))
      }),
    save: () =>
      run(async () => {
        if (!project) return
        if (!project.driveFolderUrl) updateProject(project.id, { driveFolderUrl: (await createDriveFolder(project.id)).driveFolderUrl })
        void saveTo(project.id)
      }),
    dismissMatch: () =>
      run(async () => {
        const match = info && projects ? findMatch(url, projects, info.notMatches) : null
        if (!match) return
        // Projects of one client often share its website. One answer covers them all.
        const ids = sameClientMatches(url, match, projects ?? []).map((p) => p.id)
        await Promise.all(ids.map((id) => dismiss(tool, id, "match", site)))
        setInfo((i) => i && { ...i, notMatches: [...i.notMatches, ...ids] })
      }),
    dismissPlatform: (name) =>
      run(async () => {
        if (!link) return
        await dismiss(tool, link.projectId, "platform", name)
        setInfo((i) => i && { ...i, seenPlatforms: [...i.seenPlatforms, name] })
      }),
    update: (changes) => link && updateProject(link.projectId, changes),
  }
}
