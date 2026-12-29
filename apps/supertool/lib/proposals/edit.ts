import type { Fields } from "./types.ts"

/** Page markup. Everything a person or the AI wrote must go through esc() or one of the edt helpers. */
export type Html = string

export function esc(value: unknown): string {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

export type EditKind =
  | "text" | "textarea" | "paragraph" | "cell" | "listitem" | "part" | "json"
  | "paragraph-title" | "paragraph-desc" | "finding-title" | "finding-desc" | "slow-value" | "slow-desc"
  | "case"

const span = (attrs: string, value: unknown) => `<span class="rpt-editable" contenteditable="true" ${attrs}>${esc(value)}</span>`

/** Text a person can click and change in the preview. */
export function edt(field: string, value: unknown, kind: "text" | "textarea" = "text"): Html {
  const inner = kind === "textarea" ? esc(value).replace(/\n/g, "<br>") : esc(value)
  return `<span class="rpt-editable" contenteditable="true" data-edit-field="${esc(field)}" data-edit-type="${kind}">${inner}</span>`
}

/** Paragraphs split by an empty line. */
export function edtParagraphs(field: string, text: unknown): Html {
  return blocks(text)
    .map((p, i) => `<p class="rpt-editable" contenteditable="true" data-edit-field="${esc(field)}" data-edit-type="paragraph" data-edit-index="${i}">${esc(p)}</p>`)
    .join("")
}

/** One column of a "Title | Text" row. */
export function edtCell(field: string, row: number, col: number, value: unknown): Html {
  return span(`data-edit-field="${esc(field)}" data-edit-type="cell" data-edit-row="${row}" data-edit-col="${col}"`, value)
}

/** One line of a list. */
export function edtListItem(field: string, index: number, value: unknown): Html {
  return span(`data-edit-field="${esc(field)}" data-edit-type="listitem" data-edit-index="${index}"`, value)
}

/** The title or body of a "Title - text" paragraph. */
export function edtPart(field: string, index: number, part: "title" | "body", value: unknown): Html {
  return span(`data-edit-field="${esc(field)}" data-edit-type="part" data-edit-index="${index}" data-edit-part="${part}"`, value)
}

/** One value of a JSON list, such as the pricing rows. */
export function edtJson(field: string, index: number, key: string, value: unknown): Html {
  return span(`data-edit-field="${esc(field)}" data-edit-type="json" data-edit-index="${index}" data-edit-part="${esc(key)}"`, value)
}

/** "Title - text" paragraphs with a bold title. */
export function edtTitled(field: string, text: unknown): Html {
  return blocks(text)
    .map((p, i) => {
      const t = splitTitle(p)
      const inner = t
        ? `<strong>${edtPart(field, i, "title", t.title)}</strong><br>${edtPart(field, i, "body", t.body)}`
        : edtPart(field, i, "body", p)
      return `<div class="rpt-narrative" style="${i === 0 ? "margin-top:20px;" : ""}margin-bottom:20px;padding:0">${inner}</div>`
    })
    .join("")
}

const blocks = (text: unknown) => String(text ?? "").split("\n\n").filter(Boolean)
const lines = (text: unknown) => String(text ?? "").split("\n").filter(Boolean)

/** "Fast - Loads quickly" becomes title and body. A dash far into the text is just a dash. */
export function splitTitle(text: string): { title: string; body: string } | null {
  const at = text.indexOf(" - ")
  return at > 0 && at < 60 ? { title: text.slice(0, at), body: text.slice(at + 3) } : null
}

export function setByPath(obj: unknown, path: string, value: unknown) {
  const keys = path.split(".")
  // Paths come from the page, so never let one reach an object's prototype.
  if (keys.some((k) => k === "__proto__" || k === "constructor" || k === "prototype")) return
  const last = keys.pop()!
  const target = keys.reduce<unknown>((o, k) => (o as Record<string, unknown> | null | undefined)?.[k], obj)
  if (target && typeof target === "object") (target as Record<string, unknown>)[last] = value
}

export type EditTarget = Partial<Record<"editField" | "editType" | "editIndex" | "editRow" | "editCol" | "editPart" | "caseId" | "casePath", string>>

/**
 * Puts an edit made in the preview back into the proposal's fields. defaults holds the text shown
 * for fields that are still empty, so changing one line of a default list keeps the other lines.
 * Returns new fields; the input is not changed.
 */
export function applyEdit(current: Fields, defaults: Record<string, string>, target: EditTarget, text: string): Fields {
  const fields: Fields = structuredClone(current)
  const kind = target.editType as EditKind | undefined
  const key = target.editField ?? ""
  const index = Number(target.editIndex)

  if (kind === "case") {
    const cs = target.caseId ? fields.caseStudies?.[target.caseId] : null
    if (cs && target.casePath) setByPath(cs, target.casePath, text)
    return fields
  }
  if (kind === "slow-value" || kind === "slow-desc") {
    fields._slowItemEdits ??= {}
    fields._slowItemEdits[index] = { ...fields._slowItemEdits[index], [kind === "slow-value" ? "value" : "desc"]: text }
    return fields
  }
  if (kind === "finding-title" || kind === "finding-desc") {
    const finding = fields.webFindings?.[index]
    if (finding) finding[kind === "finding-title" ? "title" : "description"] = text
    return fields
  }
  if (!key) return fields
  const value = fields[key] || defaults[key] || ""

  switch (kind) {
    case "text":
    case "textarea":
      fields[key] = text
      break
    case "paragraph": {
      const list = blocks(value)
      if (text) list[index] = text
      else list.splice(index, 1)
      fields[key] = list.join("\n\n")
      break
    }
    case "part": {
      const list = blocks(value)
      const t = splitTitle(list[index] ?? "")
      list[index] = !t ? text : target.editPart === "title" ? `${text} - ${t.body}` : `${t.title} - ${text}`
      fields[key] = list.filter(Boolean).join("\n\n")
      break
    }
    case "paragraph-title":
    case "paragraph-desc": {
      const list = blocks(value)
      const [title, ...rest] = (list[index] ?? "").split("\n")
      list[index] = kind === "paragraph-title" ? [text, ...rest].join("\n") : `${title}\n${text}`
      fields[key] = list.join("\n\n")
      break
    }
    case "cell": {
      const rows = lines(value)
      const row = Number(target.editRow)
      const cols = (rows[row] ?? "").split("|").map((c) => c.trim())
      // "|" separates columns, so it can't be part of the text.
      cols[Number(target.editCol)] = text.replace(/\s*[|\n]\s*/g, " ")
      rows[row] = Array.from(cols, (c) => c ?? "").join(" | ")
      fields[key] = rows.join("\n")
      break
    }
    case "listitem": {
      const list = lines(value)
      if (text) list[index] = text.replace(/\n+/g, " ")
      else list.splice(index, 1)
      fields[key] = list.join("\n")
      break
    }
    case "json": {
      const list = parseRows(value)
      if (list[index] && (target.editPart === "service" || target.editPart === "price")) list[index][target.editPart] = text
      fields[key] = JSON.stringify(list)
      break
    }
  }
  return fields
}

export interface PriceRow {
  service: string
  price: string
}

/** Pricing rows of the new website proposal, stored as JSON. */
export function parseRows(value: unknown): PriceRow[] {
  try {
    const rows = JSON.parse(String(value ?? "[]"))
    return Array.isArray(rows) ? rows.map((r) => ({ service: String(r?.service ?? ""), price: String(r?.price ?? "") })) : []
  } catch {
    return []
  }
}
