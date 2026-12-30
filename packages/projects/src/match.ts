import type { Project } from "./client.ts"

/** Addresses where every customer gets a subdomain, so the subdomain is what names the site. */
const HOSTS = ["webflow.io", "wordpress.com", "wpengine.com", "wpenginepowered.com", "squarespace.com", "myshopify.com", "wixsite.com", "vercel.app", "netlify.app", "pages.dev", "framer.website", "framer.app", "github.io", "leadconnectorhq.com"]
/** Parts of an address that say nothing about whose site it is. */
const PLAIN = new Set(["www", "staging", "stage", "dev", "test", "beta", "new", "preview", "demo", "com", "co", "net", "org", "gov", "edu", "app", "site"])
/** Words in a project name that say what the work is, not who it is for. */
const WORK = /\b(website|web|site|redesign|rebuild|build|design|development|seo|ghl|webflow|wordpress|squarespace|landing|page|pages|project|phase|new|the|and|inc|llc|ltd|corp|co|company|group|retainer|maintenance|audit)\b|\d+/g

const MIN_LETTERS = 5

export function hostOf(url: string): string {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, "")
  } catch {
    return ""
  }
}

const letters = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "")
const nameKey = (s: string) => letters(s.toLowerCase().replace(/&/g, " and ").replace(WORK, " "))

/** The parts of an address that could be a name: "acme-bakery.webflow.io" gives "acmebakery". */
function siteNames(host: string): string[] {
  const shared = HOSTS.find((h) => host.endsWith(`.${h}`))
  const parts = shared ? host.slice(0, -shared.length - 1).split(".") : host.split(".").slice(0, -1)
  return parts.filter((p) => !PLAIN.has(p)).map((p) => nameKey(p.replace(/-/g, " "))).filter((p) => p.length >= MIN_LETTERS)
}

/** 3: same address. 2: one is a subdomain of the other. 1: the address looks like the project or client name. */
export function matchLevel(url: string, project: Pick<Project, "name" | "client" | "website">): 0 | 1 | 2 | 3 {
  const host = hostOf(url)
  if (!host) return 0
  const site = hostOf(project.website)
  if (site && site === host) return 3
  if (site && !HOSTS.includes(site) && !HOSTS.includes(host) && (host.endsWith(`.${site}`) || site.endsWith(`.${host}`))) return 2
  const names = [project.name, project.client].map(nameKey).filter((n) => n.length >= MIN_LETTERS)
  return siteNames(host).some((s) => names.some((n) => s.includes(n) || n.includes(s))) ? 1 : 0
}

const RANK = ["active", "prospect", "on hold", "done"]

/**
 * The project a scanned site most likely belongs to. A client's projects can share one website,
 * so the closest address wins first, then the status, then projects that include the website.
 */
export function findMatch(url: string, projects: Project[], dismissed: string[] = []): Project | null {
  const found = projects
    .filter((p) => !dismissed.includes(p.id))
    .map((p) => ({ p, level: matchLevel(url, p) }))
    .filter((x) => x.level > 0)
    .sort((a, b) => b.level - a.level || RANK.indexOf(a.p.status) - RANK.indexOf(b.p.status) || Number(b.p.services.includes("Website")) - Number(a.p.services.includes("Website")))
  return found[0]?.p ?? null
}

/** The match and the same client's other projects that this address also fits. */
export const sameClientMatches = (url: string, match: Project, projects: Project[]) =>
  projects.filter((p) => p.id === match.id || (match.client && p.client === match.client && matchLevel(url, p) > 0))
