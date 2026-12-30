import type { ChecklistItem } from "@overseer/supertool-kit/checklist.ts"

/** Changes someone makes for one scan only. The team's checklist stays as it is. */

export interface ScanModule {
  id: string
  label: string
  description: string
  /** Findings this module makes: rule ids, or prefixes ending in "-". */
  rules?: string[]
}

/** pagespeed and visual are steps that get skipped. The others leave their findings out of the report. */
export const MODULES: ScanModule[] = [
  { id: "pagespeed", label: "PageSpeed", description: "Google's speed scores. Without it the score is lower." },
  { id: "visual", label: "Visual checks", description: "Gemini looks at screenshots of the site." },
  { id: "seo", label: "SEO findings", description: "Titles, descriptions, headings and schema.", rules: ["seo-"] },
  { id: "accessibility", label: "Accessibility findings", description: "Contrast, labels and alt text.", rules: ["a11y-", "alt-text-poor"] },
  { id: "sharing", label: "Social sharing findings", description: "How links look when shared.", rules: ["og-"] },
  { id: "tracking", label: "Tracking findings", description: "Missing Analytics or Search Console.", rules: ["tracking-"] },
]

export interface CustomScan {
  /** Module ids turned off. */
  off: string[]
  /** Checklist items that differ from the team's checklist, by id. */
  checks: Record<string, boolean>
}

export const FULL_SCAN: CustomScan = { off: [], checks: {} }

/** Reads what the browser sent along with a scan step. */
export function cleanCustom(input: unknown): CustomScan {
  const v = (input && typeof input === "object" ? input : {}) as { off?: unknown; checks?: unknown }
  const off = Array.isArray(v.off) ? MODULES.filter((m) => (v.off as unknown[]).includes(m.id)).map((m) => m.id) : []
  const checks = v.checks && typeof v.checks === "object" ? Object.entries(v.checks).filter((e): e is [string, boolean] => typeof e[1] === "boolean").slice(0, 200) : []
  return { off, checks: Object.fromEntries(checks) }
}

export const applyChecks = (items: ChecklistItem[], checks: Record<string, boolean>): ChecklistItem[] =>
  items.map((i) => (Object.hasOwn(checks, i.id) ? { ...i, enabled: checks[i.id] } : i))

/** Drops choices that match the checklist anyway, so switching something off and on again is not a custom scan. */
export const realChanges = (items: ChecklistItem[], checks: Record<string, boolean>): Record<string, boolean> =>
  Object.fromEntries(items.filter((i) => Object.hasOwn(checks, i.id) && checks[i.id] !== i.enabled).map((i) => [i.id, checks[i.id]]))

export function hiddenByModules(rule: string, off: string[]): boolean {
  return MODULES.some((m) => off.includes(m.id) && m.rules?.some((r) => (r.endsWith("-") ? rule.startsWith(r) : rule === r)))
}

/** Said on the audit, so nobody compares it with a full one by mistake. */
export function customNote(items: ChecklistItem[], custom: CustomScan): string | null {
  const changes = realChanges(items, custom.checks)
  const names = (on: boolean) => items.filter((i) => changes[i.id] === on).map((i) => i.label)
  const off = [...MODULES.filter((m) => custom.off.includes(m.id)).map((m) => m.label), ...names(false)]
  const on = names(true)
  if (!off.length && !on.length) return null
  return ["Custom scan.", off.length && `Turned off: ${off.join(", ")}.`, on.length && `Turned on: ${on.join(", ")}.`, "The score can differ from a full scan."].filter(Boolean).join(" ")
}
