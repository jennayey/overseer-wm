// Rules for clients and for the status of their projects, used by the server and the screens.
//
// Clients are saved in the same list as projects in the data file, marked type "client". The Apps
// Script can only add and change records in that list, so this needs no new script.

/** What a project can be, in the order the screens show them. */
export const STATUSES = ["active", "prospect", "on hold", "done"];
export const STATUS_LABELS = { active: "Active", prospect: "Prospect", "on hold": "On hold", done: "Done" };

/** Whether the client signed. */
export const STAGES = { client: "Client", prospect: "Prospect" };

/** Names that differ only in capitals or spaces are the same client. The Apps Script does the same. */
export const clientKey = (name) => String(name || "").trim().replace(/\s+/g, " ").toLowerCase();

/** Entries from before the four statuses had a separate prospect tag (kind). */
export function readStatus(m) {
  const status = STATUSES.includes(m.status) ? m.status : "active";
  return status === "active" && m.kind === "prospect" ? "prospect" : status;
}

/** True when the name belongs to this client: its own, or the older one its Drive folder still has. */
export const isClientName = (c, name) => [c.name, c.folderName].some((x) => clientKey(x) === clientKey(name));

/** The client's Drive folder and brief. Clients from before their folder was saved get it from a project. The brief can be made on either. */
export function clientLinks(client, projects) {
  const own = projects.filter((p) => p.clientId === client.id);
  const doc = client.briefDocId ? client : own.find((p) => p.briefDocId);
  return {
    folderUrl: client.clientFolderUrl || own.find((p) => p.clientFolderUrl)?.clientFolderUrl || "",
    briefUrl: doc ? `https://docs.google.com/document/d/${doc.briefDocId}/edit` : "",
  };
}

/** The clients that fit the search and filters, with the projects that made them fit. Busy clients come first. */
export function findClients(clients, projects, { q = "", stage = "", fits = null }) {
  const text = q.trim().toLowerCase();
  const has = (...parts) => parts.join(" ").toLowerCase().includes(text);
  return clients.flatMap((client) => {
    if (stage && client.stage !== stage) return [];
    const own = projects.filter((p) => p.clientId === client.id);
    const active = own.filter((p) => p.status === "active").length;
    const pool = fits ? own.filter(fits) : own;
    if (fits && !pool.length) return [];
    const named = !text || has(client.name, client.website, ...client.contacts.flatMap((c) => [c.name, c.email]));
    const matches = text ? pool.filter((p) => has(p.name, p.website)) : [];
    if (!named && !matches.length) return [];
    return [{ client, active, matches: named ? (fits ? pool : []) : matches }];
  }).sort((a, b) => (b.active > 0) - (a.active > 0) || a.client.name.localeCompare(b.client.name));
}
