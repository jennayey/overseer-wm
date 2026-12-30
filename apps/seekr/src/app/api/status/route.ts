import { dbErrorResponse } from "@overseer/db"
import { listStatuses, setStatus, syncFromTasks } from "@/lib/server/status"

export async function GET(request: Request) {
  const site = new URL(request.url).searchParams.get("site")
  if (!site) return Response.json({ error: "site is required" }, { status: 400 })
  try {
    return Response.json({ configured: true, statuses: await listStatuses(site) })
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function POST(request: Request) {
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }
  if (typeof body.site !== "string" || typeof body.issueId !== "string" || typeof body.status !== "string") {
    return Response.json({ error: "site, issueId and status are required" }, { status: 400 })
  }
  try {
    const statuses = await setStatus({
      site: body.site,
      issueId: body.issueId,
      status: body.status,
      byName: typeof body.byName === "string" ? body.byName : null,
      pages: body.pages,
      title: typeof body.title === "string" ? body.title : "",
      message: typeof body.message === "string" ? body.message : "",
    })
    return Response.json({ configured: true, statuses })
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Status must")) {
      return Response.json({ error: err.message }, { status: 400 })
    }
    return dbErrorResponse(err)
  }
}

/** Brings the fix tracker in line with the QA tasks on the connected dashboard project. */
export async function PUT(request: Request) {
  const body = await request.json().catch(() => ({}))
  if (typeof body.scanId !== "string" || !Array.isArray(body.tasks)) return Response.json({ error: "scanId and tasks are required" }, { status: 400 })
  const tasks = (body.tasks as Record<string, unknown>[])
    .filter((t) => t && typeof t.key === "string" && typeof t.done === "boolean")
    .map((t) => ({ key: t.key as string, done: t.done as boolean, doneAt: new Date(String(t.doneAt)) }))
    .filter((t) => !t.done || !Number.isNaN(t.doneAt.getTime()))
  try {
    const statuses = await syncFromTasks(body.scanId, tasks)
    if (!statuses) return Response.json({ error: "Scan not found" }, { status: 404 })
    return Response.json({ configured: true, statuses })
  } catch (err) {
    return dbErrorResponse(err)
  }
}
