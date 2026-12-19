const SKIP_EXT =
  /\.(pdf|jpe?g|png|gif|svg|webp|avif|ico|zip|gz|rar|7z|mp3|mp4|mov|avi|webm|wav|docx?|xlsx?|pptx?|csv|txt|xml|json|js|css|woff2?|ttf|eot|dmg|exe|apk)$/i

/** Adds https:// when missing. The server also runs assertPublicUrl before fetching. */
export function normalizeInputUrl(raw: string): URL {
  let value = raw.trim()
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`
  const url = new URL(value)
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only http and https URLs can be scanned")
  url.hash = ""
  return url
}

/** Blocks localhost and private network ranges so the scanner can't be pointed at internal services. */
export function assertPublicUrl(url: URL) {
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only http and https URLs can be scanned")
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "")
  const blocked =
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
  if (blocked && process.env.SEEKR_ALLOW_PRIVATE !== "1") {
    throw new Error("Private and local addresses can't be scanned")
  }
}

export function stripHash(href: string): string {
  const u = new URL(href)
  u.hash = ""
  return u.toString()
}

function bareHost(host: string) {
  return host.toLowerCase().replace(/^www\./, "")
}

export function isSameSite(a: string, b: string): boolean {
  try {
    return bareHost(new URL(a).hostname) === bareHost(new URL(b).hostname)
  } catch {
    return false
  }
}

export function isCrawlable(href: string): boolean {
  try {
    const u = new URL(href)
    return ["http:", "https:"].includes(u.protocol) && !SKIP_EXT.test(u.pathname)
  } catch {
    return false
  }
}

/** Key used to avoid scanning the same page twice (ignores trailing slash and hash). */
export function pageKey(href: string): string {
  const u = new URL(href)
  u.hash = ""
  const path = u.pathname.replace(/\/+$/, "") || "/"
  return `${bareHost(u.hostname)}${path}${u.search}`
}
