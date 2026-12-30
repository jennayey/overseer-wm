import { db, dbErrorResponse } from "@overseer/db"
import { normalizeDefaults, type ScanDefaults } from "@overseer/seekr-kit/checklist.ts"

/** The team's scan defaults: which check groups are off, and one page or the whole site. */
export async function GET() {
  try {
    const sql = await db()
    const rows = await sql<{ value: unknown }[]>`select value from seekr.settings where key = 'checklist'`
    return Response.json(normalizeDefaults(rows[0]?.value))
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function PUT(request: Request) {
  let defaults: ScanDefaults
  try {
    defaults = normalizeDefaults(await request.json())
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }
  try {
    const sql = await db()
    await sql`
      insert into seekr.settings (key, value, updated_at) values ('checklist', ${sql.json({ ...defaults })}, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()
    `
    return Response.json(defaults)
  } catch (err) {
    return dbErrorResponse(err)
  }
}
