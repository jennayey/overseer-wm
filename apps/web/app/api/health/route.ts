import { dbConfigured, ping } from "@overseer/db"
import { ZONES } from "../../../zones.ts"

/**
 * Open without a login. The keep-awake GitHub Action calls this every few days so the
 * Supabase Free project never pauses. It returns no data, only whether the database answered,
 * and which app each path forwards to, so a 404 on /seekr or /dashboard is easy to trace.
 */
export async function GET() {
  const zones = zoneStatus()
  if (!dbConfigured()) return Response.json({ ok: true, db: "not configured", zones })
  try {
    await ping()
    return Response.json({ ok: true, db: "ok", zones })
  } catch (err) {
    console.error("health check failed", err)
    return Response.json({ ok: false, db: "error", zones }, { status: 503 })
  }
}

/** What this deploy was built with (see next.config.ts). */
function zoneStatus() {
  const built = JSON.parse(process.env.OVERSEER_ZONES_BUILT || "{}") as { origins?: Record<string, string>; warnings?: string[] }
  const origins = built.origins ?? {}
  const warnings = built.warnings ?? []
  const forwards = Object.fromEntries(ZONES.map((z) => [`/${z}`, origins[z] ?? "not connected"]))
  return { forwards, warnings }
}
