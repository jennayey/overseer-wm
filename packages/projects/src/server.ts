import "server-only"
import { db, dbErrorResponse } from "@overseer/db"
import type { LinkInfo, Tool } from "./client.ts"

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")
const bad = (error: string) => Response.json({ error }, { status: 400 })

async function run(work: () => Promise<unknown>) {
  try {
    return Response.json((await work()) ?? { ok: true })
  } catch (err) {
    return dbErrorResponse(err)
  }
}

/** The /api/scan-project route of a scan tool: which dashboard project a scan belongs to. */
export function scanProjectRoutes(tool: Tool) {
  return {
    GET(request: Request) {
      const q = new URL(request.url).searchParams
      const scanId = text(q.get("scan"), 200)
      const site = text(q.get("site"), 300)
      if (!scanId) return bad("scan is required")
      return run(async (): Promise<LinkInfo> => {
        const sql = await db()
        const [row] = await sql<{ project_id: string; project_name: string; folder_url: string }[]>`
          select project_id, project_name, folder_url from shared.scan_projects where tool = ${tool} and scan_id = ${scanId}`
        const no = await sql<{ project_id: string; kind: string; subject: string }[]>`
          select project_id, kind, subject from shared.project_dismissals
          where (kind = 'match' and subject = ${site}) or (kind = 'platform' and project_id = ${row?.project_id ?? ""})`
        return {
          link: row ? { projectId: row.project_id, projectName: row.project_name, folderUrl: row.folder_url } : null,
          notMatches: no.filter((r) => r.kind === "match").map((r) => r.project_id),
          seenPlatforms: no.filter((r) => r.kind === "platform").map((r) => r.subject),
        }
      })
    },

    /** Connects a scan, or moves it to another project. */
    async PUT(request: Request) {
      const b = await request.json().catch(() => ({}))
      const scanId = text(b.scanId, 200)
      const projectId = text(b.projectId, 64)
      if (!scanId || !projectId) return bad("scanId and projectId are required")
      return run(async () => {
        const sql = await db()
        await sql`
          insert into shared.scan_projects (tool, scan_id, project_id, project_name)
          values (${tool}, ${scanId}, ${projectId}, ${text(b.projectName, 200)})
          on conflict (tool, scan_id) do update set
            folder_url = case when shared.scan_projects.project_id = excluded.project_id then shared.scan_projects.folder_url else '' end,
            project_id = excluded.project_id, project_name = excluded.project_name, connected_at = now()`
      })
    },

    /** Remembers where the files were saved, unless the scan moved to another project meanwhile. */
    async PATCH(request: Request) {
      const b = await request.json().catch(() => ({}))
      const folderUrl = text(b.folderUrl, 500)
      if (!/^https:\/\//.test(folderUrl)) return bad("folderUrl must be a link")
      return run(async () => {
        const sql = await db()
        await sql`
          update shared.scan_projects set folder_url = ${folderUrl}
          where tool = ${tool} and scan_id = ${text(b.scanId, 200)} and project_id = ${text(b.projectId, 64)}`
      })
    },

    async DELETE(request: Request) {
      const b = await request.json().catch(() => ({}))
      return run(async () => {
        const sql = await db()
        await sql`delete from shared.scan_projects where tool = ${tool} and scan_id = ${text(b.scanId, 200)}`
      })
    },

    /** Dismisses a banner for the whole team. */
    async POST(request: Request) {
      const b = await request.json().catch(() => ({}))
      const projectId = text(b.projectId, 64)
      const subject = text(b.subject, 300)
      if (!projectId || !subject || !["match", "platform"].includes(b.kind)) return bad("projectId, kind and subject are required")
      return run(async () => {
        const sql = await db()
        await sql`
          insert into shared.project_dismissals (project_id, kind, subject) values (${projectId}, ${b.kind}, ${subject})
          on conflict do nothing`
      })
    },
  }
}
