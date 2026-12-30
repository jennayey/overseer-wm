"use client"

import { useSyncExternalStore } from "react"
import { fetchLink, fetchProjects, saveFolder, type Tool, uploadScanFile } from "./client.ts"

/** The dashboard takes files up to this size (Vercel's request limit is 4.5 MB). */
const MAX_BYTES = 4_300_000

export interface ScanFile {
  name: string
  /** Made when it is that file's turn. */
  make: () => Promise<Blob> | Blob
}

export interface SaveJob {
  status: "saving" | "done" | "error"
  /** The step that is running, or what went wrong. */
  text: string
  projectId: string
  folderUrl?: string
}

// Kept outside React, so saving carries on when someone leaves the report.
const jobs = new Map<string, SaveJob>()
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => void listeners.delete(cb)
}
const set = (key: string, job: SaveJob) => {
  jobs.set(key, job)
  listeners.forEach((l) => l())
}

export function useSaveJob(tool: Tool, scanId: string): SaveJob | undefined {
  return useSyncExternalStore(subscribe, () => jobs.get(`${tool} ${scanId}`), () => undefined)
}

const two = (n: number) => String(n).padStart(2, "0")

/** Folder name for one save, such as "2026-12-30 140509 example.com full". The time is the person's own. */
export function folderName(url: string, kind: string, now = new Date()): string {
  const host = new URL(url).host.replace(/^www\./, "")
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())} ${host} ${kind}`
}

/** Saves a report's files to a new folder in the project's Drive folder. A file that fails doesn't stop the others. */
export async function saveScanFiles(tool: Tool, scanId: string, projectId: string, folder: string, files: ScanFile[]): Promise<SaveJob> {
  const key = `${tool} ${scanId}`
  const running = jobs.get(key)
  if (running?.status === "saving" && running.projectId === projectId) return running
  const problems: string[] = []
  let folderUrl = ""
  for (const [i, f] of files.entries()) {
    set(key, { status: "saving", text: `Saving file ${i + 1} of ${files.length} to Drive`, projectId })
    try {
      const blob = await f.make()
      if (blob.size > MAX_BYTES) throw new Error("it is too large (over 4 MB)")
      folderUrl = (await uploadScanFile(projectId, { tool, folder, name: f.name }, blob)).folderUrl
    } catch (err) {
      problems.push(`${f.name.split(".").pop()?.toUpperCase()}: ${err instanceof Error ? err.message : "it failed"}`)
    }
  }
  if (folderUrl) await saveFolder(tool, scanId, projectId, folderUrl).catch((err: Error) => problems.push(err.message))
  const job: SaveJob = problems.length
    ? { status: "error", text: `${folderUrl ? "Some files weren't saved." : "The files weren't saved."} ${[...new Set(problems)].join(" ")}`, projectId, folderUrl }
    : { status: "done", text: "", projectId, folderUrl }
  set(key, job)
  return job
}

/** After a scan: saves its files when it is connected to a project that has a Drive folder. */
export async function saveIfConnected(tool: Tool, scanId: string, folder: string, files: () => ScanFile[] | Promise<ScanFile[]>): Promise<SaveJob | null> {
  const { link } = await fetchLink(tool, scanId, "")
  if (!link) return null
  const project = (await fetchProjects()).find((p) => p.id === link.projectId)
  if (!project?.driveFolderUrl) return null
  return saveScanFiles(tool, scanId, project.id, folder, await files())
}
