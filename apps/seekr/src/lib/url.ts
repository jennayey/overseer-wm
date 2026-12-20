const SKIP_EXT =
  /\.(pdf|jpe?g|png|gif|svg|webp|avif|ico|zip|gz|rar|7z|mp3|mp4|mov|avi|webm|wav|docx?|xlsx?|pptx?|csv|txt|xml|json|js|css|woff2?|ttf|eot|dmg|exe|apk)$/i

// The private address guard is shared with Supertool, so it lives in @overseer/browser.
export { assertPublicUrl, normalizeInputUrl } from "@overseer/browser/url-guard"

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
