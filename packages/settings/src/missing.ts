/**
 * Every key and link the suite needs, by the name an app's /api/setup reports it with.
 * An app only says which names are missing, never a value. What to call each one and where to
 * fix it is decided here, for the banner.
 */
export type SuiteAppId = "home" | "seekr" | "supertool" | "dashboard"

type Place = "keys" | "drive" | "storage" | "home" | "dashboard"

const ITEMS: Record<string, { label: string; place: Place; /** Its project in Vercel, which keeps the original name. */ project?: string }> = {
  psi_api_key: { label: "PageSpeed Insights API key", place: "keys" },
  gemini_api_key: { label: "Gemini API key", place: "keys" },
  drive_parent: { label: "Google Drive link for client folders", place: "drive" },
  home_db: { label: "Supabase database for Dashboard", place: "storage", project: "overseer-web" },
  seekr_db: { label: "Supabase database for Website QA", place: "storage", project: "overseer-seeker" },
  supertool_db: { label: "Supabase database for Audits and Proposals", place: "storage", project: "Supertool" },
  seekr_url: { label: "Link to Website QA (SEEKR_URL)", place: "home" },
  supertool_url: { label: "Link to Audits and Proposals (SUPERTOOL_URL)", place: "home" },
  dashboard_url: { label: "Link to Clients and Projects (DASHBOARD_URL)", place: "home" },
  trello_key: { label: "Trello API key (TRELLO_KEY)", place: "dashboard" },
  trello_token: { label: "Trello token (TRELLO_TOKEN)", place: "dashboard" },
  trello_board_id: { label: "Trello board ID (TRELLO_BOARD_ID)", place: "dashboard" },
  drive_script_url: { label: "Google Drive script link (DRIVE_SCRIPT_URL)", place: "dashboard" },
  drive_secret: { label: "Google Drive script password (DRIVE_SECRET)", place: "dashboard" },
}

const VERCEL = { href: "https://vercel.com/dashboard", action: "Open Vercel", newTab: true }

const PLACES: Record<Place, (app: SuiteAppId, project?: string) => { how: string; href: string; action: string; newTab: boolean }> = {
  keys: (app) => ({ how: "", href: app === "home" ? "/settings?tab=api" : `/${app}/settings?tab=global`, action: "Add in Settings", newTab: false }),
  drive: (app) => ({ how: "", href: app === "home" ? "/settings?tab=dashboard&section=drive" : "/dashboard/settings?tab=drive", action: "Add in Clients and Projects settings", newTab: false }),
  storage: (_app, project) => ({ how: `In Vercel, connect it under Storage in the ${project} project, then redeploy.`, ...VERCEL }),
  home: () => ({ how: "In Vercel, set it in the overseer-web project, then redeploy.", ...VERCEL }),
  dashboard: () => ({ how: "In Vercel, set it in the overseer-dashboard project, then redeploy.", ...VERCEL }),
}

export type MissingRow = { name: string; label: string; how: string; href: string; action: string; newTab: boolean }

/** One row for each missing key or link. A name this version doesn't know is left out. */
export function missingRows(names: string[], app: SuiteAppId): MissingRow[] {
  return Object.entries(ITEMS)
    .filter(([name]) => names.includes(name))
    .map(([name, { label, place, project }]) => ({ name, label, ...PLACES[place](app, project) }))
}
