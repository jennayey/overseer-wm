// Rules for a dashboard entry that both the server and the screens use.

/**
 * The usual services, in the order a tag shows them. Each one has a task list of the same name.
 * A task list added in Settings can be picked as a service too, and comes after these.
 */
export const SERVICES = ["SEO", "Website", "Design", "GHL"];

/** With these three an entry reads "All services". Design is part of a website, so it isn't needed for that. */
const FULL = ["SEO", "Website", "GHL"];
export const hasAllServices = (services) => FULL.every((s) => services.includes(s));

/** The usual services first, then the others as they were picked. */
export const sortServices = (services) => [...SERVICES.filter((s) => services.includes(s)), ...new Set(services.filter((s) => !SERVICES.includes(s)))];

/** What the team is building the website on, not what the current site uses. */
export const PLATFORMS = ["Webflow", "Squarespace", "WordPress", "Other"];

/** The Website task list was called Webflow until December 2026. Saved data can still hold the old name. */
export const listName = (name) => (String(name).trim().toLowerCase() === "webflow" ? "Website" : name);

/**
 * The services of an entry saved before services were picked, read from its task lists.
 * A Design list counts as Website there, unless it is for a web or mobile app.
 */
export function servicesFromLists(lists) {
  const found = new Set(lists.map(({ name, type }) => {
    const list = String(listName(name)).toLowerCase();
    if (list === "design") return !type || type === "Website" ? "Website" : "";
    return SERVICES.find((s) => s.toLowerCase() === list);
  }));
  return SERVICES.filter((s) => found.has(s));
}

/** "SEO only", "SEO + Design", "All services", or "" when none is picked. */
export function servicesLabel(services) {
  if (!services.length) return "";
  if (hasAllServices(services)) return ["All services", ...services.filter((s) => !SERVICES.includes(s))].join(" + ");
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
