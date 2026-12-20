import { db, dbErrorResponse } from "@overseer/db"
import { normalizeDisabled } from "@/lib/checklist"

/** The team checklist: which check groups are turned off. Everything is on by default. */
export async function GET() {
  try {
    const sql = await db()
    const rows = await sql<{ value: unknown }[]>`select value from seekr.settings where key = 'checklist'`
    return Response.json({ disabled: normalizeDisabled((rows[0]?.value as { disabled?: unknown })?.disabled) })
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function PUT(request: Request) {
  let disabled: string[]
  try {
    disabled = normalizeDisabled(((await request.json()) as { disabled?: unknown }).disabled)
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }
  try {
    const sql = await db()
    await sql`
      insert into seekr.settings (key, value, updated_at) values ('checklist', ${sql.json({ disabled })}, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()
    `
    return Response.json({ disabled })
  } catch (err) {
    return dbErrorResponse(err)
  }
}
