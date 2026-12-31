import { dbErrorResponse } from "@overseer/db"
import { deleteScans, listScans, saveScan } from "@/lib/server/scans"
import type { Report } from "@/lib/types"

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const limit = Math.min(Math.max(Number(params.get("limit")) || 50, 1), 2000)
  try {
    const scans = await listScans({ site: params.get("site") || undefined, limit })
    return Response.json({ configured: true, scans })
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function POST(request: Request) {
  let report: Report
  try {
    report = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }
  if (!report?.id || !report.options?.url || !Array.isArray(report.issues) || !Array.isArray(report.pages)) {
    return Response.json({ error: "That doesn't look like a Website QA report." }, { status: 400 })
  }
  try {
    const verify = await saveScan(report)
    return Response.json({ configured: true, id: report.id, verify })
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null)
  const ids = Array.isArray(body?.ids) ? body.ids.filter((id: unknown): id is string => typeof id === "string").slice(0, 500) : []
  if (!ids.length) return Response.json({ error: "Pick at least one scan to delete." }, { status: 400 })
  try {
    return Response.json({ deleted: await deleteScans(ids) })
  } catch (err) {
    return dbErrorResponse(err)
  }
}
