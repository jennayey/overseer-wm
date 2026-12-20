import { dbConfigured, ping } from "@overseer/db"

/**
 * Open without a login. The keep-awake GitHub Action calls this every few days so the
 * Supabase Free project never pauses. It returns no data, only whether the database answered.
 */
export async function GET() {
  if (!dbConfigured()) return Response.json({ ok: true, db: "not configured" })
  try {
    await ping()
    return Response.json({ ok: true, db: "ok" })
  } catch (err) {
    console.error("health check failed", err)
    return Response.json({ ok: false, db: "error" }, { status: 503 })
  }
}
