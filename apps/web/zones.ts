/**
 * Where the home app forwards each app's path (Next.js multi-zones).
 *
 * A zone URL that points back at this home app makes Vercel answer
 * "508 INFINITE_LOOP_DETECTED", because the rewrite sends the request to itself forever.
 * So each URL is cleaned up here, and one that points at this deploy is left out
 * (that path then shows a 404 instead of a loop) with a warning in the build log.
 */
export const ZONES = ["seekr", "dashboard", "supertool"] as const
export type Zone = (typeof ZONES)[number]

const LOCAL: Record<Zone, string> = {
  seekr: "http://localhost:3001",
  dashboard: "http://localhost:3002",
  supertool: "http://localhost:3003",
}

/** This deploy's own hosts, from Vercel's system environment variables. */
export function selfHosts(env: Record<string, string | undefined>): Set<string> {
  const hosts = [env.VERCEL_URL, env.VERCEL_BRANCH_URL, env.VERCEL_PROJECT_PRODUCTION_URL, env.OVERSEER_URL]
    .filter((h): h is string => !!h)
    .map((h) => hostOf(h))
    .filter((h): h is string => !!h)
  return new Set(hosts)
}

function hostOf(value: string): string | null {
  try {
    return new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`).host.toLowerCase()
  } catch {
    return null
  }
}

/**
 * Turns what someone typed in Vercel into an origin: adds https:// when missing,
 * drops a trailing slash and a trailing /<zone> (the zone adds its own path).
 */
export function cleanZoneUrl(zone: Zone, raw: string): string | null {
  const value = raw.trim()
  if (!value) return null
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
  } catch {
    return null
  }
  let path = url.pathname.replace(/\/+$/, "")
  if (path === `/${zone}`) path = ""
  return `${url.protocol}//${url.host}${path}`
}

export function zoneOrigins(env: Record<string, string | undefined>): { origins: Partial<Record<Zone, string>>; warnings: string[] } {
  const self = selfHosts(env)
  const onVercel = !!env.VERCEL
  const origins: Partial<Record<Zone, string>> = {}
  const warnings: string[] = []
  for (const zone of ZONES) {
    const key = `${zone.toUpperCase()}_URL`
    const raw = env[key]
    if (!raw) {
      if (onVercel) warnings.push(`${key} is not set, so /${zone} shows a 404 until it is.`)
      else origins[zone] = LOCAL[zone]
      continue
    }
    const origin = cleanZoneUrl(zone, raw)
    if (!origin) {
      warnings.push(`${key} is not a valid URL ("${raw}"), so /${zone} is turned off.`)
      continue
    }
    const host = new URL(origin).host.toLowerCase()
    if (self.has(host)) {
      warnings.push(`${key} points at this home app (${host}), which would loop forever. Use the ${zone} project's own URL. /${zone} is turned off.`)
      continue
    }
    origins[zone] = origin
  }
  return { origins, warnings }
}
