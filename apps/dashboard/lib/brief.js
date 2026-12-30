// Rules for the client brief that both the server and the form use.

import { BRIEF_SERVICES, FIELDS, LINK_LABELS, TEAM_ROLES, clientTabs, projectTab } from "../config/brief.js";
import { GENERAL } from "../config/checklists.js";
import { PLATFORMS, SERVICES, sortServices, toWebsite } from "./entry.js";

const ownerOf = (p, list) => p.categories.find((c) => c.name.toLowerCase() === (list || GENERAL).toLowerCase());

const linkField = (l) => LINK_LABELS.find(([, words]) => words.test(l.label))?.[0];

const onlyFilled = (a) => Object.fromEntries(Object.entries(a).filter(([, v]) => (Array.isArray(v) ? v.length : v)));

/** What the client's record fills in on the form. */
export function prefillClient(client) {
  const contact = client?.contacts[0];
  return onlyFilled({
    client: client?.name,
    contact: contact && [contact.name, contact.role].filter(Boolean).join(", "),
    email: contact?.email,
    phone: contact?.phone,
    website: client?.website,
    driveFolder: client?.folderUrl,
  });
}

/** What the dashboard already knows, as form answers. Only filled fields are included. */
export function prefill(p, dashboardLink, client) {
  const lists = p.categories.map((c) => c.name);
  const a = {
    ...prefillClient(client),
    client: p.client,
    projectName: p.name,
    services: BRIEF_SERVICES.filter((s) => lists.includes(s) || p.services.includes(s)),
    platform: p.platform,
    website: p.website || p.clientWebsite,
    projectType: p.retainer ? "Monthly retainer" : "",
    startDate: p.startDate,
    dueDate: p.dueDate,
    driveFolder: p.driveFolderUrl,
    dashboardLink,
  };
  for (const [key, , list] of TEAM_ROLES) a[key] = ownerOf(p, list)?.owner || (list && p.monthly?.find((x) => x.name === list)?.owner);
  for (const l of p.links) {
    const key = linkField(l);
    if (key && !a[key]) a[key] = l.url;
  }
  return onlyFilled(a);
}

const sameLink = (a, b) => (toWebsite(a) || a || "") === (toWebsite(b) || b || "");

/**
 * Answers that differ from the project on the dashboard, for the "also update the project?" notice.
 * Each has the text to show and the `body` that updates it. Cleared fields are left out, so a
 * blank in the brief never empties something on the dashboard. The project's name is left out too:
 * its Drive folder and Trello cards carry it.
 */
export function projectChanges(p, a) {
  const out = [];
  const add = (key, label, from, to, body) => out.push({ key, label, from: from || "Not set", to, body });
  const platform = a.services?.includes("Website") ? a.platform : "";
  if (PLATFORMS.includes(platform) && platform !== p.platform) add("platform", FIELDS.platform.label, p.platform, platform, { platform });
  if (a.website && !sameLink(a.website, p.website || p.clientWebsite)) add("website", FIELDS.website.label, p.website || p.clientWebsite, a.website, { website: a.website });
  if (a.driveFolder && a.driveFolder !== p.driveFolderUrl) add("driveFolder", FIELDS.driveFolder.label, p.driveFolderUrl, a.driveFolder, { driveFolderUrl: a.driveFolder });
  if (!p.retainer && ["Monthly retainer", "Mixed"].includes(a.projectType)) add("projectType", "Retainer", "No", "Yes", { retainer: true });
  for (const key of ["startDate", "dueDate"]) if (a[key] && a[key] !== p[key]) add(key, FIELDS[key].label, shownDate(p[key]), shownDate(a[key]), { [key]: a[key] });
  // The brief only knows the usual services, so the project's other ones are kept.
  const services = sortServices([...(a.services || []), ...p.services.filter((s) => !SERVICES.includes(s))]);
  // A list without its tag, such as Design on an older project, is filled in and isn't a change.
  const filled = prefill(p).services || [];
  if (a.services?.length && a.services.join() !== filled.join() && services.join() !== p.services.join()) add("services", FIELDS.services.label, p.services.join(", "), services.join(", "), { services });
  for (const [key, label, list] of TEAM_ROLES) {
    const c = ownerOf(p, list);
    if (c && a[key] && a[key] !== c.owner) add(key, label, c.owner, a[key], { owners: { [c.name]: a[key] } });
  }
  for (const [key] of LINK_LABELS) {
    const link = p.links.find((l) => linkField(l) === key);
    const label = FIELDS[key].label.replace(" (if applicable)", "");
    if (a[key] && !sameLink(a[key], link?.url)) add(key, label, link?.url, a[key], { link: { old: link, label, url: a[key] } });
  }
  return out;
}

/** One update for all the picked changes. */
export function changesToBody(p, changes) {
  const body = {};
  for (const { body: { owners, link, ...rest } } of changes) {
    Object.assign(body, rest);
    if (owners) body.owners = { ...body.owners, ...owners };
    if (link) {
      const links = body.links || p.links;
      body.links = link.old ? links.map((l) => (l === link.old ? { ...l, url: link.url } : l)) : [...links, { label: link.label, url: link.url }];
    }
  }
  return body;
}

/** "2026-12-30" as "Dec 30, 2026". */
export function shownDate(day) {
  const d = new Date(`${day}T00:00:00Z`);
  return /^\d{4}-\d\d-\d\d$/.test(day) && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
    : "";
}

/** Form answers made safe for the doc. Throws an Error with a plain message for a bad link. */
export function cleanAnswers(raw) {
  const out = {};
  for (const [key, f] of Object.entries(FIELDS)) {
    const v = raw?.[key];
    if (f.type === "chips") { out[key] = f.options.filter((o) => Array.isArray(v) && v.includes(o)); continue; }
    const text = String(v ?? "").trim();
    if (!text) continue;
    if (f.type === "select") { if (f.options.includes(text)) out[key] = text; }
    else if (f.type === "date") out[key] = shownDate(text);
    else if (f.type === "url") {
      const url = /^https?:\/\/\S+$/i.test(text) ? text.slice(0, 2000) : toWebsite(text);
      if (!url) throw new Error(`${f.label} doesn't look like a web address (got "${text.slice(0, 100)}").`);
      out[key] = url;
    } else if (f.type === "long" || f.type === "lines") out[key] = text.replace(/\r/g, "").slice(0, 4000);
    else out[key] = text.replace(/\s+/g, " ").slice(0, 500);
  }
  if (!out.services?.includes("Website")) delete out.platform;
  if (out.projectType === "One-time") delete out.retainerCycle;
  return out;
}

/** What the Apps Script needs to make the brief. It saves the doc at the top of the client's folder. */
export function briefRequest(project, client, answers) {
  const a = { ...answers, client, projectName: answers.projectName || project.name };
  return {
    id: project.id, client, docTitle: `${client} - Client brief`, prospect: project.kind === "prospect",
    clientTabs: clientTabs(a), projectTab: projectTab(a),
  };
}

/**
 * The same for a client without a project. The script always adds one tab after the client's own
 * tabs, so the last of those goes in the project's place and the doc has no project tab yet.
 */
export function clientBriefRequest(client, answers) {
  const tabs = clientTabs({ ...answers, client: client.name });
  return {
    id: client.id, client: client.folderName, clientFolderId: client.clientFolderId, docTitle: `${client.name} - Client brief`, prospect: client.stage === "prospect",
    clientTabs: tabs.slice(0, -1), projectTab: { ...tabs.at(-1), children: [] },
  };
}
