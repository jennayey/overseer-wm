/**
 * PDF export, shared by Seekr and Supertool. A report is turned into plain HTML with
 * pdfDocument(), then printed by headless Chromium. The PDF is made on request and
 * never stored on the server.
 */

export interface PdfSection {
  heading: string
  /** A short paragraph under the heading. */
  text?: string
  head?: string[]
  rows?: (string | number)[][]
}

export interface PdfInput {
  title: string
  subtitle?: string
  stats?: { label: string; value: string | number }[]
  sections: PdfSection[]
  footer?: string
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
}

/**
 * Column rules, so a long URL never pushes the other columns off the page: short values stay on one
 * line, everything else wraps anywhere but keeps enough room to read.
 */
function columnStyles(head: string[], rows: (string | number)[][]): string[] {
  const count = Math.max(head.length, ...rows.map((r) => r.length))
  return Array.from({ length: count }, (_, i) => {
    const longest = Math.max(...[head[i], ...rows.map((r) => r[i])].flatMap((v) => String(v ?? "").split("\n")).map((line) => line.length))
    return longest <= 14 ? "white-space:pre" : `min-width:${Math.min(longest, 22)}ch`
  })
}

/** Black and white report page, matching the suite's zinc look. */
export function pdfDocument(input: PdfInput): string {
  const e = escapeHtml
  const stats = input.stats?.length
    ? `<div class="stats">${input.stats.map((s) => `<div class="stat"><div class="label">${e(s.label)}</div><div class="value">${e(s.value)}</div></div>`).join("")}</div>`
    : ""
  const sections = input.sections
    .map((s) => {
      const col = s.rows?.length ? columnStyles(s.head ?? [], s.rows) : []
      const table = s.rows?.length
        ? `<table>${s.head ? `<thead><tr>${s.head.map((h, i) => `<th style="${col[i]}">${e(h)}</th>`).join("")}</tr></thead>` : ""}<tbody>${s.rows
            .map((r) => `<tr>${r.map((c, i) => `<td style="${col[i]}">${e(c)}</td>`).join("")}</tr>`)
            .join("")}</tbody></table>`
        : ""
      return `<section><h2>${e(s.heading)}</h2>${s.text ? `<p>${e(s.text)}</p>` : ""}${table}</section>`
    })
    .join("")
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${e(input.title)}</title><style>
*{box-sizing:border-box}body{font-family:Geist,Inter,system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#09090b;font-size:11px;line-height:1.45;margin:0}
h1{font-size:22px;margin:0 0 2px}h2{font-size:14px;margin:22px 0 6px;padding-bottom:4px;border-bottom:1px solid #e4e4e7;break-after:avoid}
.sub{color:#71717a;margin:0 0 14px;word-break:break-all}p{margin:0 0 6px;color:#3f3f46}
.stats{display:flex;gap:8px;margin:12px 0}.stat{flex:1;border:1px solid #e4e4e7;border-radius:8px;padding:8px 10px}
.stat:first-child{background:#18181b;color:#fafafa;border-color:#18181b}.label{font-size:9px;opacity:.7}.value{font-size:18px;font-weight:600}
table{width:100%;border-collapse:collapse;table-layout:auto}th{text-align:left;font-weight:600;color:#52525b;background:#f4f4f5}
th,td{border:1px solid #e4e4e7;padding:4px 6px;vertical-align:top;overflow-wrap:anywhere;white-space:pre-line}tr{break-inside:avoid}
footer{margin-top:20px;break-before:avoid;color:#a1a1aa;font-size:9px}
</style></head><body><h1>${e(input.title)}</h1>${input.subtitle ? `<p class="sub">${e(input.subtitle)}</p>` : ""}${stats}${sections}${
    input.footer ? `<footer>${e(input.footer)}</footer>` : ""
  }</body></html>`
}

