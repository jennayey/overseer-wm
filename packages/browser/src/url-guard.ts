/**
 * Private address guard (moved from Seekr). Every app that fetches or opens a URL a person
 * typed must run assertPublicUrl first, so the scanner can't be pointed at internal services.
 * Safe to import in the browser too (normalizeInputUrl is used by forms).
 */

/** Adds https:// when missing. The server also runs assertPublicUrl before fetching. */
export function normalizeInputUrl(raw: string): URL {
  let value = raw.trim()
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`
  const url = new URL(value)
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only http and https URLs can be scanned")
  url.hash = ""
  return url
}

export function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "")
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal") ||
    host.endsWith(".local") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^f[cd][0-9a-f]{2}:/.test(host) ||
    /^fe80:/.test(host)
  )
}

/** Throws for non-http(s) URLs and for localhost or private network addresses. */
export function assertPublicUrl(url: URL, env: Record<string, string | undefined> = process.env) {
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only http and https URLs can be scanned")
  }
  // OVERSEER_ALLOW_PRIVATE=1 (or Seekr's old SEEKR_ALLOW_PRIVATE=1) allows local testing.
  const allow = env.OVERSEER_ALLOW_PRIVATE === "1" || env.SEEKR_ALLOW_PRIVATE === "1"
  if (isPrivateHost(url.hostname) && !allow) {
    throw new Error("Private and local addresses can't be scanned")
  }
}
