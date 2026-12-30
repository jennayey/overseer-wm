import "server-only"
import { dbConfigured } from "@overseer/db"
import { getSetting, SETTINGS, type SettingKey } from "./index.ts"

/**
 * What an app with a database is missing, by the names in missing.ts. Never a value.
 * Each app answers for itself, because an environment variable set in one Vercel project
 * doesn't reach the others.
 */
export async function setupResponse(app: "home" | "seekr" | "supertool", alsoMissing: string[] = []): Promise<Response> {
  const missing = [...alsoMissing]
  let unknown = false
  // Without a database no key can be saved, so that comes first and the keys are asked for after it.
  if (!dbConfigured()) missing.push(`${app}_db`)
  else {
    try {
      for (const key of Object.keys(SETTINGS) as SettingKey[]) if (!(await getSetting(key))) missing.push(key)
    } catch (err) {
      console.error("setup check failed", err)
      unknown = true
    }
  }
  return Response.json({ missing, unknown }, { headers: { "cache-control": "no-store" } })
}
