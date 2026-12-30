// Rules for a dashboard entry that both the server and the screens use.

/** The services a client can have. An entry can have any number of them. */
export const SERVICES = ["SEO", "Website", "GHL"];

/** What the team is building the website on, not what the current site uses. */
export const PLATFORMS = ["Webflow", "Squarespace", "WordPress", "Other"];

/** The Website task list was called Webflow until December 2026. Saved data can still hold the old name. */
export const listName = (name) => (String(name).trim().toLowerCase() === "webflow" ? "Website" : name);

/** The services that task lists point to. A Design list counts as Website unless it is for a web or mobile app. */
export function servicesFromLists(lists) {
  const found = new Set(lists.map(({ name, type }) => {
    const list = String(listName(name)).toLowerCase();
    if (list === "design") return !type || type === "Website" ? "Website" : "";
    return SERVICES.find((s) => s.toLowerCase() === list);
  }));
  return SERVICES.filter((s) => found.has(s));
}

/** "SEO only", "SEO + GHL", "All services", or "" when none is picked. */
export function servicesLabel(services) {
  if (!services.length) return "";
  if (services.length === SERVICES.length) return "All services";
  return services.length === 1 ? `${services[0]} only` : services.join(" + ");
}

/** Turns "acme.com" into "https://acme.com". Returns null when it isn't a web address. */
export function toWebsite(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  if (text.length > 300) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    const real = /^https?:$/.test(url.protocol) && !url.username && !url.password && /^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(url.hostname);
    return real ? url.href.replace(/\/$/, "") : null;
  } catch {
    return null;
  }
}

/** Each client name once. Names that differ only in capitals or spaces are the same client. */
export function clientNames(projects) {
  const found = new Map();
  for (const { client } of projects) {
    const name = String(client || "").trim().replace(/\s+/g, " ");
    if (name && !found.has(name.toLowerCase())) found.set(name.toLowerCase(), name);
  }
  return [...found.values()].sort((a, b) => a.localeCompare(b));
}
