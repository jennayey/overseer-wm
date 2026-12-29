import "server-only"
import { DbNotConfigured, dbErrorResponse, dbConfigured } from "@overseer/db"
import { getSetting, type SettingKey, SETTINGS } from "@overseer/settings"

/** An error with a message that is safe to show to the person. */
export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Runs a route and turns errors into JSON the screens can show. */
export async function answer(work: () => Promise<unknown>): Promise<Response> {
  try {
    const out = await work()
    return out instanceof Response ? out : Response.json(out ?? { ok: true })
  } catch (err) {
    if (err instanceof HttpError) return Response.json({ error: err.message }, { status: err.status })
    if (err instanceof DbNotConfigured || (err as { code?: unknown })?.code) return dbErrorResponse(err)
    console.error(err)
    return Response.json({ error: err instanceof Error ? err.message.slice(0, 400) : "Something went wrong." }, { status: 500 })
  }
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "That request could not be read.")
  return body as Record<string, unknown>
}

export function checkId(value: unknown): string {
  if (typeof value !== "string" || !/^[\w-]{1,80}$/.test(value)) throw new HttpError(400, "That id is not valid.")
  return value
}

export const optionalId = (value: unknown): string | null => (value === null || value === undefined || value === "" ? null : checkId(value))

export function idList(value: unknown): string[] {
  if (!Array.isArray(value) || !value.length) throw new HttpError(400, "Pick at least one row.")
  return value.slice(0, 500).map(checkId)
}

export const str = (value: unknown, max = 200) => (typeof value === "string" ? value.trim().slice(0, max) : "")

export async function apiKey(key: SettingKey): Promise<string | null> {
  return dbConfigured() ? getSetting(key).catch(() => null) : process.env[SETTINGS[key].env] || null
}

export const newId = () => crypto.randomUUID()
