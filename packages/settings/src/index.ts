import "server-only"
import { db, dbConfigured } from "@overseer/db"

/**
 * Global settings shared by every Overseer app, stored in shared.settings.
 * Values are read only on the server and never sent to the browser in full.
 * An environment variable acts as a fallback when nothing is saved yet.
 */
export const SETTINGS = {
  psi_api_key: { label: "PageSpeed Insights API key", env: "PSI_API_KEY", secret: true },
  gemini_api_key: { label: "Gemini API key", env: "GEMINI_API_KEY", secret: true },
} as const

export type SettingKey = keyof typeof SETTINGS

export function isSettingKey(key: string): key is SettingKey {
  return Object.hasOwn(SETTINGS, key)
}

/** The value to use: the saved one, else the environment variable, else null. */
export async function getSetting(key: SettingKey): Promise<string | null> {
  const sql = await db()
  const rows = await sql<{ value: unknown }[]>`select value from shared.settings where key = ${key}`
  const saved = rows[0]?.value
  if (typeof saved === "string" && saved) return saved
  return process.env[SETTINGS[key].env] || null
}

/** Saves a value, or clears it when value is empty. */
export async function setSetting(key: SettingKey, value: string): Promise<void> {
  const sql = await db()
  const trimmed = value.trim()
  if (!trimmed) {
    await sql`delete from shared.settings where key = ${key}`
    return
  }
  await sql`
    insert into shared.settings (key, value, updated_at)
    values (${key}, ${sql.json(trimmed)}, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()
  `
}

export type SettingSummary = {
  key: SettingKey
  label: string
  /** Where the value comes from right now. */
  source: "saved" | "env" | "none"
  /** Last 4 characters only, so the page can show which key is in use. */
  hint: string | null
}

/** Safe to send to the browser: says whether each key is set, never the key itself. */
export async function summarizeSettings(): Promise<SettingSummary[]> {
  const sql = await db()
  const rows = await sql<{ key: string; value: unknown }[]>`select key, value from shared.settings`
  const saved = new Map(rows.map((r) => [r.key, r.value]))
  return (Object.keys(SETTINGS) as SettingKey[]).map((key) => {
    const s = saved.get(key)
    const env = process.env[SETTINGS[key].env]
    const value = typeof s === "string" && s ? s : env || null
    return {
      key,
      label: SETTINGS[key].label,
      source: typeof s === "string" && s ? "saved" : env ? "env" : "none",
      hint: value ? value.slice(-4) : null,
    }
  })
}

/** Which keys are set, for the indicator in the top bar. Works without a database, like the apps do. */
export async function settingsStatus(): Promise<{ key: SettingKey; set: boolean }[]> {
  if (dbConfigured()) return (await summarizeSettings()).map((s) => ({ key: s.key, set: s.source !== "none" }))
  return (Object.keys(SETTINGS) as SettingKey[]).map((key) => ({ key, set: !!process.env[SETTINGS[key].env] }))
}
