/**
 * Partner themes. The default colors live in report-css.ts; a partner stores only the ones it
 * changes, such as { accent: "#0055ff" }.
 */
export const THEME_TOKENS = [
  { key: "accent", label: "Accent", main: true, default: "#e2115a", hint: "Section labels, arrows, highlights, cover gradient" },
  { key: "tint", label: "Tint", main: true, default: "#fffff0", hint: 'Table rows, callouts, "After" cards' },
  { key: "dark", label: "Dark base", main: false, default: "#000000", hint: "Cover and divider gradient end, table headers" },
  { key: "text", label: "Text", main: false, default: "#161616", hint: "All body and heading text" },
  { key: "text-muted", label: "Muted text", main: false, default: "#9ca3af", hint: "Small labels, units, footer" },
  { key: "on-dark", label: "Text on dark", main: false, default: "#ffffff", hint: "Cover and divider text" },
  { key: "page", label: "Page background", main: false, default: "#ffffff", hint: "Page paper" },
  { key: "surface", label: "Gray card", main: false, default: "#f4f4f4", hint: '"Before" cards and stat cards' },
  { key: "border", label: "Borders", main: false, default: "#dde0e5", hint: "Hairlines and dividers" },
  { key: "good", label: "Score: good", main: false, default: "#16a34a", hint: "PageSpeed 90 and up" },
  { key: "warn", label: "Score: needs work", main: false, default: "#d39000", hint: "PageSpeed 50 to 89" },
  { key: "poor", label: "Score: poor", main: false, default: "#ff3131", hint: "PageSpeed under 50" },
] as const

export type ThemeKey = (typeof THEME_TOKENS)[number]["key"]
export type Theme = Partial<Record<ThemeKey, string>>

export function normalizeHex(value: unknown): string | null {
  let v = String(value ?? "").trim().toLowerCase()
  if (/^#[0-9a-f]{3}$/.test(v)) v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`
  return /^#[0-9a-f]{6}$/.test(v) ? v : null
}

/** Keeps known colors with a valid hex code, and drops ones equal to the default. */
export function cleanTheme(input: unknown): Theme {
  const out: Theme = {}
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
  for (const t of THEME_TOKENS) {
    const hex = normalizeHex(src[t.key])
    if (hex && hex !== t.default) out[t.key] = hex
  }
  return out
}

/** Inline CSS variables for a page; empty for the default theme. */
export function themeStyle(partner: { theme?: unknown } | null): string {
  return Object.entries(cleanTheme(partner?.theme))
    .map(([k, v]) => `--rpt-${k}:${v};`)
    .join("")
}
