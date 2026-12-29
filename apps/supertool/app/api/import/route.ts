import { db } from "@overseer/db"
import { IMPORT_TABLES, type ImportRow, type ImportTable } from "@/lib/import"
import { answer, HttpError, readBody } from "@/lib/server/http"

export const maxDuration = 60

/** Columns that may be imported. Anything else in the file is ignored. */
const COLUMNS: Record<ImportTable, string[]> = {
  images: ["id", "kind", "mime", "bytes", "data", "created_at"],
  partners: ["id", "name", "logo_image_id", "theme", "created_at"],
  industries: ["id", "name", "context", "items", "created_at"],
  lists: ["id", "name", "created_at"],
  audits: ["id", "list_id", "url", "host", "status", "partner_id", "industry_id", "total_score", "scores", "audit_data", "checklist_data", "pagespeed_data", "fail_label", "fail_detail", "notes", "created_at", "started_at", "finished_at"],
  proposals: ["id", "type", "audit_id", "title", "data", "ready_at", "created_at", "updated_at"],
  cases: ["id", "data", "created_at"],
  config: ["key", "value"],
}
const JSON_COLUMNS = new Set(["theme", "items", "scores", "audit_data", "checklist_data", "pagespeed_data", "value"])

/** Adds rows from the import file. Rows that already exist are left alone, so it is safe to run twice. */
export const POST = (request: Request) =>
  answer(async () => {
    const b = await readBody(request)
    const table = b.table as ImportTable
    if (!IMPORT_TABLES.includes(table) || !Array.isArray(b.rows) || !b.rows.length || b.rows.length > 1000) throw new HttpError(400, "This is not a Supertool import file.")
    const sql = await db()
    let added = 0
    await sql.begin(async (tx) => {
      for (const row of b.rows as ImportRow[]) {
        const values: Record<string, unknown> = {}
        for (const c of COLUMNS[table]) {
          const v = row?.[c]
          if (v === undefined || v === null) continue
          values[c] = table === "images" && c === "data" ? Buffer.from(String(v), "base64") : JSON_COLUMNS.has(c) || c === "data" ? tx.json(v as never) : v
        }
        const id = values.id ?? values.key
        if (typeof id !== "string" || !/^[\w-]{1,80}$/.test(id)) throw new HttpError(400, "A row in the file has no valid id.")
        added += (await tx`insert into ${tx(`supertool.${table}`)} ${tx(values as Record<string, string>)} on conflict do nothing`).count
      }
    })
    return { added, skipped: b.rows.length - added }
  })
