/** Shape of the file that carries the original Supertool's data into Overseer. Used by the Import page. */
export const IMPORT_FORMAT = "supertool-import-1"

/** Order matters: later tables point at earlier ones. */
export const IMPORT_TABLES = ["images", "partners", "industries", "lists", "audits", "proposals", "cases", "config"] as const
export type ImportTable = (typeof IMPORT_TABLES)[number]
export type ImportRow = Record<string, unknown> & { id?: string; key?: string }

export interface ImportFile {
  format: string
  tables: Partial<Record<ImportTable, ImportRow[]>>
}

export const IMPORT_LABELS: Record<ImportTable, string> = {
  images: "Pictures and fonts",
  partners: "Partners",
  industries: "Industries",
  lists: "Lists",
  audits: "Audits",
  proposals: "Proposals",
  cases: "Case studies",
  config: "Checklist and default texts",
}

/** Splits rows into requests under Vercel's 4.5 MB limit. */
export function chunkRows(rows: ImportRow[], maxChars = 3_000_000): ImportRow[][] {
  const out: ImportRow[][] = []
  let size = Infinity
  for (const row of rows) {
    const n = JSON.stringify(row).length
    if (size + n > maxChars) {
      out.push([])
      size = 0
    }
    out.at(-1)!.push(row)
    size += n
  }
  return out
}
