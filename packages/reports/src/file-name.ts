/** File names for every saved report, the same in all tools. */

/**
 * The site's name: the title of its home page. Scans from the original Supertool can lack the home page.
 * Then it is the part that most page titles share, like "Oak Dental" in "Our team - Oak Dental".
 */
export function siteTitle(url: string, pages: { url: string; title?: string | null; error?: string }[]): string {
  const key = (u: string) => u.replace(/^https?:\/\/(www\.)?/i, "").replace(/#.*$/, "").replace(/\/+$/, "").toLowerCase()
  const titled = pages.filter((r) => !r.error && r.title?.trim())
  const home = titled.find((r) => key(r.url) === key(url)) ?? titled.find((r) => key(r.url) === key(new URL(url).origin))
  if (home) return home.title!
  const seen = new Map<string, number>()
  for (const r of titled) {
    const parts = r.title!.split(/\s+[-|\u2013\u2014\u00b7\u00bb]\s+|\s*\|\s*/).map((p) => p.trim()).filter(Boolean)
    if (parts.length > 1) for (const p of new Set([parts[0], parts.at(-1)!])) seen.set(p, (seen.get(p) ?? 0) + 1)
  }
  const [name, count] = [...seen].sort((a, b) => b[1] - a[1])[0] ?? ["", 0]
  return count >= 3 && count >= titled.length / 2 ? name : ""
}

/**
 * Name of a saved report, without its ending: "Site title (example.com) December 30 2026 1-04 PM".
 * The time is when the file is made, where the person is. Code on a server must pass their time zone.
 */
export function reportFileName(url: string, pages: { url: string; title?: string | null; error?: string }[], now = new Date(), timeZone?: string): string {
  // Characters that Windows or Mac file names can't hold.
  const safe = (s: string) => s.replace(/[\\/:*?"<>|\p{Cc}]+/gu, "-").replace(/\s+/g, " ").trim()
  const short = [...safe(siteTitle(url, pages))].slice(0, 80).join("").replace(/^[.\s-]+|[.\s-]+$/g, "")
  const site = safe(new URL(url).host.replace(/^www\./, ""))
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone }).formatToParts(now).map((x) => [x.type, x.value]),
  )
  return `${short && short !== site ? `${short} (${site})` : site} ${p.month} ${p.day} ${p.year} ${p.hour}-${p.minute} ${p.dayPeriod}`
}
