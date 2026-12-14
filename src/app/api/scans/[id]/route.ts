import { dbErrorResponse } from "@/lib/server/db"
import { deleteScan, getScan } from "@/lib/server/scans"

export async function GET(_request: Request, ctx: RouteContext<"/api/scans/[id]">) {
  const { id } = await ctx.params
  try {
    const report = await getScan(id)
    if (!report) return Response.json({ error: "Scan not found" }, { status: 404 })
    return Response.json({ configured: true, report })
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/scans/[id]">) {
  const { id } = await ctx.params
  try {
    await deleteScan(id)
    return Response.json({ ok: true })
  } catch (err) {
    return dbErrorResponse(err)
  }
}
