/** Safe to import in the browser: the shape of a teammate and the rules for a valid one. */
export type TeammateInput = { name: string; email: string; role: string }
export type Teammate = TeammateInput & { id: number }

const MAX = 200

/** Trims the fields and says what is wrong, if anything. Role is optional. */
export function parseTeammate(body: unknown): { value: TeammateInput } | { error: string } {
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>
  const text = (key: string) => (typeof raw[key] === "string" ? (raw[key] as string).trim() : "")
  const value = { name: text("name"), email: text("email"), role: text("role") }
  if (!value.name) return { error: "Add a name." }
  if (!/^[^\s@]+@[^\s@]+$/.test(value.email)) return { error: "Add a valid email address." }
  if (Object.values(value).some((v) => v.length > MAX)) return { error: `Keep each field under ${MAX} characters.` }
  return { value }
}
