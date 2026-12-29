import "server-only"
import { db } from "@overseer/db"
import { newId } from "./http.ts"

/**
 * Screenshots are working files: they are deleted after 3 days, and the oldest go first when they
 * take up more than the cap, so the free database plan (500 MB) never fills up. Any screenshot can
 * be taken again from the audit.
 */
const KEEP_DAYS = 3
const CAP_BYTES = 100_000_000

export type Viewport = "desktop" | "mobile"

export async function saveShot(auditId: string, pageUrl: string, viewport: Viewport, data: Buffer) {
  const sql = await db()
  await sql`insert into supertool.screenshots (id, audit_id, page_url, viewport, bytes, data)
    values (${newId()}, ${auditId}, ${pageUrl}, ${viewport}, ${data.length}, ${data})
    on conflict (audit_id, page_url, viewport) do update set data = excluded.data, bytes = excluded.bytes, created_at = now()`
  await purgeShots()
}

export async function purgeShots() {
  const sql = await db()
  await sql`delete from supertool.screenshots where created_at < now() - make_interval(days => ${KEEP_DAYS})`
  await sql`delete from supertool.screenshots where id in (
    select id from (select id, sum(bytes) over (order by created_at desc, id) as total from supertool.screenshots) s where total > ${CAP_BYTES})`
}

export async function getShot(auditId: string, pageUrl: string, viewport: Viewport): Promise<Buffer | null> {
  const sql = await db()
  const rows = await sql<{ data: Buffer }[]>`select data from supertool.screenshots where audit_id = ${auditId} and page_url = ${pageUrl} and viewport = ${viewport}
    and created_at > now() - make_interval(days => ${KEEP_DAYS})`
  return rows[0]?.data ?? null
}

export async function listShots(auditId: string): Promise<{ pageUrl: string; viewport: Viewport; createdAt: string }[]> {
  const sql = await db()
  const rows = await sql<{ pageUrl: string; viewport: Viewport; createdAt: Date }[]>`select page_url as "pageUrl", viewport, created_at as "createdAt" from supertool.screenshots
    where audit_id = ${auditId} and created_at > now() - make_interval(days => ${KEEP_DAYS})`
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))
}
