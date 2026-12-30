/**
 * Browser calls for connecting scans to dashboard projects.
 * Projects come from the dashboard's own API on the same domain, with the same login, so the
 * scan tools need no Google Drive or Trello keys. Which scan belongs to which project is kept
 * in the shared database, through each tool's own /api/scan-project.
 */
export type Tool = "seekr" | "supertool"

export interface Project {
  id: string
  name: string
  /** The client's name. Empty on a project that has no client yet. */
  client: string
  kind: "project" | "prospect"
  /** active, prospect, on hold or done */
  status: string
  website: string
  services: string[]
  platform: string
  driveFolderUrl: string
  scanNotes: { date: string; text: string }[]
}

export interface QaTask {
  id: string
  name: string
  done: boolean
  doneAt: string
  source: { tool: string; site: string; key: string }
  trello: { state: "open" | "missing" | "unknown"; list: string; url: string } | null
}

export interface ScanLink {
  projectId: string
  projectName: string
  folderUrl: string
}

export interface LinkInfo {
  link: ScanLink | null
  /** Projects someone said this site is not. */
  notMatches: string[]
  /** Platforms someone already looked at for the connected project. */
  seenPlatforms: string[]
}

const DASHBOARD = "/dashboard"
/** "Client - Project", because two clients can have a project with the same name. */
export const fullName = (p: Pick<Project, "name" | "client">) => (p.client ? `${p.client} - ${p.name}` : p.name)
export const projectPage = (id: string) => `${DASHBOARD}/projects/${id}`

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, init)
  } catch {
    throw new Error("Could not reach Overseer. Check your connection.")
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || data === null) throw new Error(data?.error ?? (res.status === 504 ? "This took too long. Try again." : `The project dashboard didn't answer (${res.status}).`))
  return data as T
}
const send = <T>(url: string, method: string, body: unknown) => request<T>(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) })

// ---- the dashboard ----

const project = (id: string) => `${DASHBOARD}/api/projects/${encodeURIComponent(id)}`

export const fetchProjects = () => request<{ projects: Project[] }>(`${DASHBOARD}/api/projects`).then((r) => r.projects)
export const createDriveFolder = (id: string) => send<{ driveFolderUrl: string }>(`${project(id)}/drive`, "POST", {})
export const setPlatform = (id: string, platform: string) => send<unknown>(project(id), "PATCH", { platform })
export const addScanNote = (id: string, note: string) => send<{ scanNotes: Project["scanNotes"] }>(project(id), "PATCH", { addScanNote: note })
export const uploadScanFile = (id: string, query: { tool: Tool; folder: string; name: string }, file: Blob) =>
  request<{ folderUrl: string }>(`${project(id)}/scan-files?${new URLSearchParams(query)}`, { method: "POST", headers: { "content-type": file.type || "application/octet-stream" }, body: file })

/** Saves a proposal's PDF in its project, or in _outreach under the partner when there is no project. */
export const saveProposalFile = (body: { proposalId: string; projectId: string; partner: string }) =>
  send<{ folderUrl: string; fileUrl: string }>(`${DASHBOARD}/api/proposals`, "POST", body)

export const fetchQa = (id: string) => request<{ project: Project; tasks: QaTask[] }>(`${project(id)}/qa`)
export const addQa = (id: string, body: { site: string; link: string; scannedAt: string; trello: boolean; items: { key: string; name: string }[] }) =>
  send<{ project: Project; tasks: QaTask[]; added: number; trelloError?: string }>(`${project(id)}/qa`, "POST", body)

// ---- the link, kept by each tool ----

const own = (tool: Tool) => `/${tool}/api/scan-project`

export const fetchLink = (tool: Tool, scanId: string, site: string) => request<LinkInfo>(`${own(tool)}?${new URLSearchParams({ scan: scanId, site })}`)
export const saveLink = (tool: Tool, scanId: string, p: Pick<Project, "id" | "name" | "client">) => send<unknown>(own(tool), "PUT", { scanId, projectId: p.id, projectName: fullName(p) })
export const saveFolder = (tool: Tool, scanId: string, projectId: string, folderUrl: string) => send<unknown>(own(tool), "PATCH", { scanId, projectId, folderUrl })
export const removeLink = (tool: Tool, scanId: string) => send<unknown>(own(tool), "DELETE", { scanId })
export const dismiss = (tool: Tool, projectId: string, kind: "match" | "platform", subject: string) => send<unknown>(own(tool), "POST", { projectId, kind, subject })
