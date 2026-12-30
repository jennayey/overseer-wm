/**
 * Every key and link the suite needs, by the name an app's /api/setup reports it with.
 * An app only says which names are missing, never a value. What to call each one and where to
 * fix it is decided here, for the banner.
 */
export type SuiteAppId = "home" | "seekr" | "supertool" | "dashboard"

type Place = "keys" | "drive" | "storage" | "home" | "dashboard"

const ITEMS: Record<string, { label: string; place: Place }> = {
  psi_api_key: { label: "PageSpeed Insights API key", place: "keys" },
  gemini_api_key: { label: "Gemini API key", place: "keys" },
  drive_parent: { label: "Google Drive link for client folders", place: "drive" },
  home_db: { label: "Supabase database for Overseer", place: "storage" },
  seekr_db: { label: "Supabase database for Seekr", place: "storage" },
  supertool_db: { label: "Supabase database for Supertool", place: "storage" },
  seekr_url: { label: "Link to Seekr (SEEKR_URL)", place: "home" },
  supertool_url: { label: "Link to Supertool (SUPERTOOL_URL)", place: "home" },
  dashboard_url: { label: "Link to the Dashboard (DASHBOARD_URL)", place: "home" },
  trello_key: { label: "Trello API key (TRELLO_KEY)", place: "dashboard" },
  trello_token: { label: "Trello token (TRELLO_TOKEN)", place: "dashboard" },
  trello_board_id: { label: "Trello board ID (TRELLO_BOARD_ID)", place: "dashboard" },
  drive_script_url: { label: "Google Drive script link (DRIVE_SCRIPT_URL)", place: "dashboard" },
  drive_secret: { label: "Google Drive script password (DRIVE_SECRET)", place: "dashboard" },
}

const VERCEL = { href: "https://vercel.com/dashboard", action: "Open Vercel", newTab: true }

const PLACES: Record<Place, (app: SuiteAppId) => { how: string; href: string; action: string; newTab: boolean }> = {
  keys: (app) => ({ how: "", href: app === "home" ? "/settings?tab=api" : `/${app}/settings?tab=global`, action: "Add in Settings", newTab: false }),
  drive: (app) => ({ how: "", href: app === "home" ? "/settings?tab=dashboard&section=drive" : "/dashboard/settings?tab=drive", action: "Add in Dashboard settings", newTab: false }),
  storage: () => ({ how: "In Vercel, connect it under Storage in that app's project, then redeploy.", ...VERCEL }),
  home: () => ({ how: "In Vercel, set it in the home app's project, then redeploy.", ...VERCEL }),
  dashboard: () => ({ how: "In Vercel, set it in the Dashboard project, then redeploy.", ...VERCEL }),
}

export type MissingRow = { place: Place; labels: string[]; how: string; href: string; action: string; newTab: boolean }

/** One row for each place to fix things. A name this version doesn't know is left out. */
export function missingRows(names: string[], app: SuiteAppId): MissingRow[] {
  return (Object.keys(PLACES) as Place[]).flatMap((place) => {
    const labels = Object.keys(ITEMS).filter((name) => ITEMS[name].place === place && names.includes(name)).map((name) => ITEMS[name].label)
    if (!labels.length) return []
    const row = PLACES[place](app)
    return [{ place, labels, ...row, how: labels.length > 1 ? row.how.replace("set it", "set them").replace("connect it", "connect them").replace("that app's project", "each app's project") : row.how }]
  })
}
