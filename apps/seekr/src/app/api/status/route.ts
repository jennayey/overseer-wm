import { dbErrorResponse } from "@/lib/server/db"
import { listStatuses, setStatus } from "@/lib/server/status"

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
