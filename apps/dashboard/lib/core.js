// Core API for the project dashboard.
// Runs on any platform with Web standard fetch/Request/Response
// (Next.js on Vercel, Node 18+ for tests).
// Trello and Drive clients are shared packages (@overseer/trello, @overseer/drive).
//
// Where things live:
//   * Google Drive (through your Apps Script, DRIVE_SCRIPT_URL): one private
//     JSON file with the settings, projects and every project's task list.
//     The Apps Script also creates client and project folders.
//   * Trello: nothing is created until you click "Add to Trello" on a task.
//     Then one card goes into the board's "Backlog" list (TRELLO_LIST_NAME),
//     titled "<Client> - <Project> - <Category> | <Task>". A retainer's monthly
//     task has its month before the task: "... | Jan 2027 - <Task>".
//   * Done: tick a task in the dashboard. If the task is on Trello, ticking it
//     also marks the Trello card complete, and completing the card in Trello
//     shows the task as done here.

import { GENERAL, DEFAULT_TEAM, DEFAULT_LISTS } from "../config/checklists.js";
import { CLIENT_FOLDERS, OUTREACH_FOLDER, PROJECT_FOLDERS, PROPOSALS_FOLDER, README_NAME, SCAN_FOLDERS, TOP_FOLDERS, readmeText } from "@overseer/dashboard-kit/drive-folders.js";
import { trello, trelloSnapshot, findBacklogList, trelloListName } from "@overseer/trello";
import { driveCall, driveConfigured } from "@overseer/drive";
import { STATUSES, clientKey, isClientName, readStatus } from "./clients.js";
import { genericSteps, missingItems } from "@overseer/dashboard-kit/checklists.js";
import { PLATFORMS, listName, servicesFromLists, sortServices, toWebsite } from "./entry.js";
import { briefRequest, cleanAnswers, clientBriefRequest, shownDate } from "./brief.js";
import { cleanMonthly, cleanMonths, isMonth, monthFolder, monthLabel, monthShort, monthTasks, monthlyProblem, monthlySteps } from "./months.js";
import { monthTab } from "../config/brief.js";
import { alertFinished, alertMessage, alertMonth, alertsView, cleanAlerts, readAlerts, saveAlerts, sendChat, testMessage } from "./alerts.js";
import { MAX_FILE_BYTES, QA_LIST, alreadyAdded, cleanFileName, cleanScanNotes, cleanSource, fileType, projectSummary } from "./scans.js";

const NEEDED_ENV = ["TRELLO_KEY", "TRELLO_TOKEN", "TRELLO_BOARD_ID", "DRIVE_SCRIPT_URL", "DRIVE_SECRET"];
const MAX_TRELLO_PER_CALL = 20;
const MAX_TASK_CHARS = 20000;
const NEEDED_SCRIPT_VERSION = 3;
const CLIENT_FOLDER_VERSION = 5; // the first script that knows client folders
const MONTH_TAB_VERSION = 7; // the first script that adds month tabs to a brief
const EMPTY_CLIENT_VERSION = 8; // the first script that makes a client's folder before there is a project

// ---------- helpers ----------

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireEnv(env, keys) {
  const missing = keys.filter((k) => !env[k]);
  if (missing.length) throw new HttpError(500, `Server is missing settings: ${missing.join(", ")}`);
}

const lines = (text) => String(text || "").split(/\r?\n/).map((t) => t.trim()).filter(Boolean);
const asLines = (v, max = 300) => (Array.isArray(v) ? v.map((t) => cleanText(t, max)).filter(Boolean) : lines(v).map((t) => t.slice(0, max)));

function cleanUrl(u) {
  u = String(u || "").trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) throw new HttpError(400, `Links must start with http:// or https:// (got "${u}")`);
  return u;
}

// A website can be typed without https://. Empty is fine.
function cleanWebsite(v) {
  const url = toWebsite(v);
  if (url === null) throw new HttpError(400, `The website doesn't look like a web address (got "${cleanText(v, 100)}").`);
  return url;
}

// The picked services in their usual order. Without a pick, they come from the entry's task lists.
function cleanServices(v, lists) {
  if (!Array.isArray(v)) return servicesFromLists(lists);
  return sortServices(v.map(cleanCategory).filter((x) => x && x !== GENERAL && x !== QA_LIST)).slice(0, 20);
}

// A day from a date field, such as "2027-01-05". Empty is fine.
function cleanDay(v) {
  const day = String(v || "").trim();
  if (day && !shownDate(day)) throw new HttpError(400, `"${cleanText(day, 40)}" isn't a date.`);
  return day;
}

function cleanText(s, max = 200) {
  return String(s ?? "").trim().slice(0, max);
}

// Accepts a Drive folder link (My Drive or shared drive) or a bare folder id.
function driveFolderId(v) {
  v = String(v || "").trim();
  if (!v) return "";
  const m = v.match(/\/folders\/([A-Za-z0-9_-]{10,})/) || v.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{10,}$/.test(v)) return v;
  throw new HttpError(400, "The Drive parent folder must be a Google Drive folder link or folder id.");
}

function cleanCategory(v) {
  return listName(cleanText(v, 40).replace(/[|]/g, "-"));
}

function newId() {
  return globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : `id${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function cardTitle(project, task) {
  return `${project.client ? `${project.client} - ` : ""}${project.name} - ${task.category} | ${task.month ? `${monthShort(task.month)} - ` : ""}${task.name}`.slice(0, 500);
}

function cardDescription(project, task) {
  const out = [];
  if (task?.link) out.push(`**Seekr report:** ${task.link}`);
  if (project.client) out.push(`**Client:** ${project.client}`);
  if (project.driveFolderUrl) out.push(`**Drive folder:** ${project.driveFolderUrl}`);
  if (project.briefUrl) out.push(`**Project brief:** ${project.briefUrl}`);
  out.push("", "_Added from the project dashboard._");
  return out.join("\n");
}

// ---------- Google Drive storage (through the Apps Script web app) ----------

function copyList(l) {
  const types = (l.types || []).map((t) => ({ name: t.name, tasks: [...t.tasks] }));
  return types.length ? { name: l.name, tasks: [...types[0].tasks], types } : { name: l.name, tasks: [...(l.tasks || [])] };
}

// The first Design list was a [DRAFT] placeholder. If it was never edited, swap in the
// approved Design types. Only the library changes; existing projects are untouched.
function upgradeDesignDraft(settings) {
  const i = settings.lists.findIndex((l) => l.name.toLowerCase() === "design");
  const l = settings.lists[i];
  if (l && !l.types && l.tasks.length && l.tasks.every((t) => t.startsWith("[DRAFT]"))) {
    settings.lists[i] = copyList(DEFAULT_LISTS.find((d) => d.name === "Design"));
  }
  return settings;
}

function defaultSettings() {
  return {
    team: [...DEFAULT_TEAM],
    driveParent: "",
    lists: DEFAULT_LISTS.map(copyList),
  };
}

async function loadData(env) {
  const d = await driveCall(env, "getData");
  if ((d.version || 0) < NEEDED_SCRIPT_VERSION) {
    throw new HttpError(502, "Your Google Apps Script is out of date. Paste the latest packages/drive/apps-script/Code.gs into Apps Script and deploy a new version.");
  }
  const stored = d.data || {};
  const settings = stored.settings ? genericSteps(upgradeDesignDraft(validateSettings({ ...stored.settings, lists: renameWebflow(stored.settings.lists) }))) : defaultSettings();
  // Clients are kept in the same list. Removed records stay in the file but are never shown.
  const records = (Array.isArray(stored.projects) ? stored.projects : []).filter((x) => x && !x.removed);
  const clients = records.filter((x) => x.type === "client").map(normalizeClient).filter((c) => c.id && c.name);
  // The Google Chat alerts keep their own record there too.
  const alerts = readAlerts(records);
  const projects = records.filter((x) => x.type !== "client" && x.type !== "alerts").map((p) => normalizeProject(p, clients)).filter((p) => p.id && p.name);
  // Every brief ever made, also from removed records, so a client never gets a second doc.
  const briefs = (Array.isArray(stored.projects) ? stored.projects : []).filter((x) => x?.briefDocId);
  return { settings, clients, projects, briefs, alerts, version: d.version };
}

// ---------- settings ----------

// Renames a saved Webflow list to Website. When there is already a Website list, both are
// kept in it as one list, so no step is lost.
function renameWebflow(lists) {
  if (!Array.isArray(lists)) return lists;
  const out = [];
  for (const l of lists) {
    const name = listName(l?.name || "");
    const same = name === "Website" && out.find((x) => String(x.name).trim().toLowerCase() === "website");
    if (!same) { out.push({ ...l, name }); continue; }
    const steps = asLines(l.tasks);
    if (same.types?.length) same.types = same.types.map((t, i) => (i ? t : { ...t, tasks: [...new Set([...asLines(t.tasks), ...steps])] }));
    same.tasks = [...new Set([...asLines(same.tasks), ...steps])];
  }
  return out;
}

function validateSettings(body) {
  const team = [...new Set(asLines(body.team, 80))];
  const driveParent = String(body.driveParent || "").trim().slice(0, 300);
  driveFolderId(driveParent); // validates
  const seen = new Set();
  const lists = [];
  for (const l of Array.isArray(body.lists) ? body.lists : []) {
    const name = cleanText(l && l.name, 40).replace(/[|]/g, "-");
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) throw new HttpError(400, `The category "${name}" appears twice.`);
    seen.add(key);
    // Optional types (e.g. Design: Website, Web app, Mobile app), each with its own steps.
    const types = [];
    for (const t of Array.isArray(l.types) ? l.types : []) {
      const tn = cleanText(t && t.name, 40).replace(/[|]/g, "-");
      if (!tn) continue;
      if (types.some((x) => x.name.toLowerCase() === tn.toLowerCase())) throw new HttpError(400, `The type "${tn}" appears twice in ${name}.`);
      types.push({ name: tn, tasks: asLines(t.tasks) });
    }
    const tasks = types.length ? [...types[0].tasks] : asLines(l.tasks);
    const size = types.length ? types.flatMap((t) => t.tasks).join("\n").length : tasks.join("\n").length;
    if (size > MAX_TASK_CHARS) throw new HttpError(400, `The "${name}" checklist is too long.`);
    lists.push(types.length ? { name, tasks, types } : { name, tasks });
  }
  const general = lists.find((l) => l.name.toLowerCase() === GENERAL.toLowerCase()) || { name: GENERAL, tasks: [] };
  general.name = GENERAL;
  return { team, driveParent, lists: [general, ...lists.filter((l) => l !== general)] };
}

// ---------- projects and tasks ----------

function normalizeTask(t = {}) {
  return {
    id: cleanText(t.id, 64),
    category: listName(cleanText(t.category, 40)),
    name: cleanText(t.name, 300),
    done: Boolean(t.done),
    trelloCardId: t.trelloCardId || "",
    trelloUrl: t.trelloUrl || "",
    doneAt: t.done ? cleanText(t.doneAt, 40) : "",
    ...(isMonth(t.month) ? { month: t.month } : {}),
    // Tasks added from a Seekr report link back to it.
    ...(t.link ? { link: String(t.link) } : {}),
    ...(cleanSource(t.source) ? { source: cleanSource(t.source) } : {}),
  };
}

// One entry per list. Webflow and Website count as the same list.
function cleanCategories(list) {
  const out = [];
  for (const c of Array.isArray(list) ? list : []) {
    const next = { name: listName(cleanText(c.name, 40)), owner: cleanText(c.owner, 80), type: cleanText(c.type, 40) };
    const same = next.name === "Website" && out.find((x) => x.name === next.name);
    if (same) { same.owner ||= next.owner; same.type ||= next.type; } else if (next.name) out.push(next);
  }
  return out;
}

// Entries from before the platform field: a Webflow task list means the site is on Webflow.
function cleanPlatform(m) {
  if (m.platform !== undefined) return PLATFORMS.includes(m.platform) ? m.platform : "";
  return Array.isArray(m.categories) && m.categories.some((c) => cleanText(c.name).toLowerCase() === "webflow") ? "Webflow" : "";
}

function normalizeClient(m = {}) {
  const name = cleanText(m.name, 100);
  return {
    id: cleanText(m.id, 64),
    name,
    stage: m.stage === "client" ? "client" : "prospect",
    website: cleanText(m.website, 300),
    contacts: cleanContacts(m.contacts),
    notes: cleanText(m.notes, 2000),
    // The script finds the Drive folder and the brief by name, so a renamed client keeps the first one here.
    folderName: cleanText(m.folderName, 100) || name,
    // Their folder in Drive, made when the client was saved. Empty on clients from before that.
    clientFolderId: m.clientFolderId || "",
    readmeFolderId: m.readmeFolderId || "", // the client folder that has its README
    clientFolderUrl: m.clientFolderUrl || "",
    // Set when the brief was made on the client's page.
    briefDocId: m.briefDocId || "",
    briefClient: cleanText(m.briefClient),
    createdAt: m.createdAt || new Date().toISOString(),
  };
}

function cleanContacts(list) {
  return (Array.isArray(list) ? list : []).slice(0, 20)
    .map((c) => ({ name: cleanText(c?.name, 100), role: cleanText(c?.role, 100), email: cleanText(c?.email, 200), phone: cleanText(c?.phone, 60) }))
    .filter((c) => c.name || c.role || c.email || c.phone);
}

// `clients` gives a project its client's current name and website.
function normalizeProject(m = {}, clients = []) {
  const categories = cleanCategories(m.categories);
  const client = clients.find((c) => c.id === m.clientId);
  return {
    id: cleanText(m.id, 64),
    name: cleanText(m.name, 100),
    // Whether this work was ever signed. A paused or lost pitch stays a prospect here.
    kind: m.kind === "prospect" || m.status === "prospect" ? "prospect" : "project",
    status: readStatus(m),
    retainer: Boolean(m.retainer),
    startDate: cleanText(m.startDate, 10),
    dueDate: cleanText(m.dueDate, 10),
    services: cleanServices(m.services, categories),
    platform: cleanPlatform(m),
    clientId: client?.id || "",
    // Without a client record this is the name someone typed on the project.
    client: client?.name || cleanText(m.client),
    // Empty means the project is about the client's own website.
    website: cleanText(m.website, 300),
    clientWebsite: client?.website || "",
    categories,
    tasks: Array.isArray(m.tasks) ? firstOfEach(m.tasks).filter((t) => !t.removed).map(normalizeTask).filter((t) => t.id && t.name) : [],
    // Retainers: the lists that repeat every month, and the months added so far.
    monthly: cleanMonthly(m.monthly),
    months: cleanMonths(m.months),
    team: Array.isArray(m.team) ? m.team.map((t) => cleanText(t, 80)).filter(Boolean) : [],
    links: Array.isArray(m.links)
      ? m.links.filter((l) => l && l.url).map((l) => ({ label: cleanText(l.label, 60) || "Link", url: String(l.url) }))
      : [],
    driveFolderUrl: m.driveFolderUrl || "",
    driveFolderId: m.driveFolderId || "",
    // The name its Drive folder was made with, only set once the project got another name.
    folderName: cleanText(m.folderName, 100),
    // The client's own folder, which holds this project's folder. Empty on entries from before that layout.
    clientFolderId: m.clientFolderId || "",
    clientFolderUrl: m.clientFolderUrl || "",
    briefUrl: m.briefUrl || "",
    // Set when the dashboard made the brief: the client's Google Doc and this project's tab in it.
    briefDocId: m.briefDocId || "",
    briefTabId: m.briefTabId || "",
    briefClient: cleanText(m.briefClient),
    notes: cleanText(m.notes, 2000),
    scanNotes: cleanScanNotes(m.scanNotes),
    createdAt: m.createdAt || new Date().toISOString(),
  };
}

// Two people adding a month at once save its tasks twice under the same ids. The Apps Script
// changes the first one, so that is the one to read.
function firstOfEach(tasks) {
  const seen = new Set();
  return tasks.filter((t) => t && !seen.has(t.id) && seen.add(t.id));
}

function makeTasks(category, names) {
  return asLines(names).map((name) => ({ id: newId(), category, name, done: false, trelloCardId: "", trelloUrl: "" }));
}

// A tab counts only in the doc it was made in: a brief that was made again starts without month tabs.
const hasTab = (p, m) => Boolean(m.tabId && p.briefDocId && m.tabDocId === p.briefDocId);

// The lists people own on a project, with the open tasks of every month counted in the list they belong to.
function ownedLists(p) {
  const lists = p.categories.map(({ name, owner, total, done }) => ({ name, owner, total, done }));
  for (const x of [...p.monthly.map((m) => ({ name: m.name, owner: m.owner, total: 0, done: 0 })), ...p.months.flatMap((m) => m.lists)]) {
    const same = lists.find((l) => sameName(l.name, x.name) && (l.owner === x.owner || !x.owner));
    if (same) { same.total += x.total; same.done += x.done; } else lists.push({ ...x });
  }
  return lists;
}

// Adds Trello status and progress to each project, and builds the workload table.
function buildView(projects, snapshot, team) {
  const listNames = new Map((snapshot?.lists || []).map((l) => [l.id, l.name]));
  const view = projects.map((p) => {
    const tasks = p.tasks.map((t) => {
      const card = t.trelloCardId ? snapshot?.cards.get(t.trelloCardId) : null;
      return {
        ...t,
        // Done if ticked here, or completed in Trello.
        done: t.done || Boolean(card && card.dueComplete),
        trello: t.trelloCardId
          ? card
            ? { state: "open", list: listNames.get(card.idList) || "", url: card.shortUrl || t.trelloUrl }
            : { state: snapshot ? "missing" : "unknown", list: "", url: t.trelloUrl }
          : null,
      };
    });
    const names = [...p.categories.map((c) => c.name)];
    const setup = tasks.filter((t) => !t.month);
    for (const t of setup) if (!names.includes(t.category)) names.push(t.category);
    const categories = names.map((name) => {
      const ct = setup.filter((t) => t.category === name);
      const done = ct.filter((t) => t.done).length;
      return {
        name,
        owner: p.categories.find((c) => c.name === name)?.owner || "",
        type: p.categories.find((c) => c.name === name)?.type || "",
        total: ct.length,
        done,
        percent: ct.length ? Math.round((done / ct.length) * 100) : 0,
      };
    });
    // A month's lists, each with its owner: the one picked for the month, else the owner of the project's own list.
    const ownerOf = (name) => p.monthly.find((x) => sameName(x.name, name))?.owner || p.categories.find((c) => sameName(c.name, name))?.owner || "";
    const months = p.months.filter((m) => !m.removed).map((m) => {
      const mt = tasks.filter((t) => t.month === m.month);
      const lists = [...new Set(mt.map((t) => t.category))].map((name) => {
        const lt = mt.filter((t) => t.category === name);
        return { name, owner: ownerOf(name), total: lt.length, done: lt.filter((t) => t.done).length };
      });
      return {
        month: m.month, label: monthLabel(m.month), folderUrl: m.folderUrl, lists, total: mt.length, done: mt.filter((t) => t.done).length,
        tabUrl: hasTab(p, m) ? `https://docs.google.com/document/d/${p.briefDocId}/edit?tab=${m.tabId}` : "",
      };
    });
    const total = tasks.length;
    const done = tasks.filter((t) => t.done).length;
    return { ...p, months, tasks, categories, total, done, percent: total ? Math.round((done / total) * 100) : 0 };
  });

  const names = new Set(team);
  for (const p of view) {
    p.team.forEach((n) => names.add(n));
    ownedLists(p).forEach((c) => c.owner && names.add(c.owner));
  }
  const active = view.filter((p) => p.status === "active" || p.status === "prospect");
  const workload = [...names].map((name) => {
    const onProjects = active.filter((p) => p.team.includes(name) || ownedLists(p).some((c) => c.owner === name));
    const owned = active.flatMap((p) => ownedLists(p).filter((c) => c.owner === name));
    return {
      name,
      activeProjects: onProjects.length,
      projectNames: onProjects.map((p) => (p.client ? `${p.name} (${p.client})` : p.name)),
      ownedLists: owned.length,
      openTasks: owned.reduce((a, c) => a + (c.total - c.done), 0),
    };
  });
  workload.sort((a, b) => b.activeProjects - a.activeProjects || a.name.localeCompare(b.name));
  return { projects: view, workload };
}

// Cards completed in Trello are saved as done here, so the task stays done
// even after the card is archived in Trello.
async function saveTrelloCompletions(env, projects, snapshot) {
  if (!snapshot) return;
  for (const p of projects) {
    const updates = p.tasks
      .filter((t) => !t.done && t.trelloCardId && snapshot.cards.get(t.trelloCardId)?.dueComplete)
      .map((t) => ({ taskId: t.id, fields: { done: true, doneAt: new Date().toISOString() } }));
    if (!updates.length) continue;
    await driveCall(env, "updateTasks", { id: p.id, updates });
    for (const u of updates) Object.assign(p.tasks.find((t) => t.id === u.taskId), u.fields);
  }
}

async function viewOne(env, project, clients) {
  project = normalizeProject(project, clients);
  let snapshot = null;
  if (project.tasks.some((t) => t.trelloCardId)) snapshot = await trelloSnapshot(env).catch(() => null);
  await saveTrelloCompletions(env, [project], snapshot);
  return buildView([project], snapshot, []).projects[0];
}

// ---------- routes ----------

// Everything the dashboard shows, with what was completed in Trello saved.
async function loadView(env) {
  const [data, snapshot] = await Promise.all([loadData(env), trelloSnapshot(env)]);
  await saveTrelloCompletions(env, data.projects, snapshot);
  return { ...data, snapshot, view: buildView(data.projects, snapshot, data.settings.team) };
}

async function routeDashboard(env, site) {
  const { settings, clients, alerts, snapshot, view } = await loadView(env);
  await quietly(alertFinished(env, alerts, view.projects, site));
  return json({
    settings,
    clients,
    alerts: alertsView(alerts, env),
    board: { name: snapshot.board.name, url: snapshot.board.url, list: trelloListName(env) },
    ...view,
  });
}

// ---------- Google Chat alerts ----------

// An alert that fails never stops the work that caused it. The scheduled check tries it again.
const quietly = (work) => work.catch((e) => console.error("Google Chat alert failed:", e.message));

// Called every 30 minutes by Vercel (vercel.json), which sends CRON_SECRET along. There is no login on this one.
async function routeCron(request, env, site) {
  if (!env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) throw new HttpError(401, "Not allowed.");
  requireEnv(env, NEEDED_ENV);
  if (!(await loadData(env)).alerts.webhook) return json({ on: false });
  const { alerts, view } = await loadView(env);
  // One failing says nothing about the other. An error status makes the run show as failed in Vercel.
  // One at a time, because Chat takes one message a second.
  let failed;
  for (const run of [
    () => alertFinished(env, alerts, view.projects, site),
    () => alertMonth(env, alerts, view.projects, site),
    ...alerts.messages.map((m) => () => alertMessage(env, alerts, m, site)),
  ]) {
    try { await run(); } catch (e) { failed ||= e; }
  }
  if (failed) throw failed;
  return json({ on: true });
}

async function routeSaveAlerts(env, body) {
  const { alerts, projects } = await loadData(env);
  const fields = cleanAlerts(alerts, body);
  // Only turning alerts on needs to know what is finished already, also in Trello.
  const done = fields.webhook && !alerts.webhook ? (await loadView(env)).view.projects : projects;
  await saveAlerts(env, alerts, fields, done);
  return json(alertsView({ ...alerts, ...fields }, env));
}

async function routeTestAlert(env, body) {
  const text = testMessage(body.kind, body.text);
  const { alerts } = await loadData(env);
  if (!alerts.webhook) throw new HttpError(409, "Save a webhook link first.");
  await sendChat(alerts.webhook, text);
  return json({ ok: true });
}

// Which keys and links are missing, for the banner in every app. Names only, never a value.
// The names are explained in packages/settings/src/missing.ts.
async function routeSetup(env) {
  const missing = NEEDED_ENV.filter((k) => !env[k]).map((k) => k.toLowerCase());
  let unknown = false;
  if (driveConfigured(env)) {
    try {
      if (!(await loadData(env)).settings.driveParent) missing.push("drive_parent");
    } catch {
      unknown = true; // Drive didn't answer, which says nothing about the link.
    }
  }
  return json({ missing, unknown });
}

async function routeSaveSettings(env, body) {
  const settings = validateSettings(body);
  await driveCall(env, "saveSettings", { settings });
  return json({ settings });
}

// Adds new checklist items to every current project that uses the list. It only adds what a
// project is missing, so it is safe to run again after an error.
async function routeAddToProjects(env, body) {
  const { settings, projects } = await loadData(env);
  const wanted = (Array.isArray(body.added) ? body.added : []).slice(0, 100)
    .map((a) => ({ list: cleanText(a?.list, 40), type: cleanText(a?.type, 40), steps: asLines(a?.steps) }));
  const updated = [];
  const failed = [];
  for (const { project, items } of missingItems(projects, settings.lists, wanted)) {
    try {
      await driveCall(env, "addTasks", { id: project.id, tasks: items.flatMap((x) => makeTasks(x.category, x.names)) });
      updated.push(project.name);
    } catch (e) {
      failed.push({ name: project.name, error: e.message });
    }
  }
  return json({ updated, failed });
}

// Puts the README in a client's folder, once for each folder. A failure is tried again with
// their next folder and never stops anything. Returns the fields to save on the client.
async function addReadme(env, client, folderId) {
  if (!folderId || client.readmeFolderId === folderId) return {};
  try {
    await driveCall(env, "saveFile", { folderId, path: "", name: README_NAME, mimeType: "text/plain", data: Buffer.from(readmeText()).toString("base64") });
    return { readmeFolderId: folderId };
  } catch {
    return {};
  }
}

// Makes the project's folder, with everything in it, inside the client's folder.
// Returns the fields to save on the project. The client's record keeps the client folder too.
async function makeProjectFolder(env, settings, { name, client, status, createdAt }, record) {
  if (!client) throw new HttpError(400, `Pick a client for ${name} first. Its Drive folder goes inside the client's folder.`);
  const r = await driveCall(env, "createProjectFolder", {
    parentId: driveFolderId(settings.driveParent), client: record?.folderName || client, clientFolderId: record?.clientFolderId || "", prospect: record ? record.stage === "prospect" : status === "prospect", name, date: createdAt,
    topFolders: TOP_FOLDERS, clientFolders: CLIENT_FOLDERS, folders: PROJECT_FOLDERS,
  });
  const folder = { clientFolderUrl: r.clientUrl, clientFolderId: r.clientId };
  // The project keeps the link as well, so a failure here loses nothing.
  if (record) {
    const fields = { ...(record.clientFolderId !== r.clientId ? folder : {}), ...(await addReadme(env, record, r.clientId)) };
    if (Object.keys(fields).length) await driveCall(env, "updateProject", { id: record.id, fields }).then(() => Object.assign(record, fields), () => null);
  }
  return { driveFolderUrl: r.url, driveFolderId: r.id, ...folder };
}

function projectName(value) {
  const name = cleanText(value, 100).replace(/[|]/g, "-");
  if (!name) throw new HttpError(400, "Project name is required.");
  return name;
}

// `others` are the projects it is compared with. The script finds a project's folder by name, so the name
// a renamed project's folder still has isn't free either.
function checkProjectName(name, client, others) {
  const mine = others.filter((p) => p.clientId === (client?.id || ""));
  if (mine.some((p) => sameName(p.name, name))) {
    throw new HttpError(409, `${client ? `${client.name} already has a project` : "There is already a project"} named "${name}".`);
  }
  const folder = mine.find((p) => sameName(p.folderName, name));
  if (folder) throw new HttpError(409, `The Drive folder of ${folder.name} is still named "${name}". Pick another name.`);
}

async function routeCreate(env, body) {
  const name = projectName(body.name);
  const owners = body.owners && typeof body.owners === "object" ? body.owners : {};
  const briefUrl = cleanUrl(body.briefUrl);
  const website = cleanWebsite(body.website);
  const links = (Array.isArray(body.links) ? body.links : [])
    .filter((l) => l && String(l.url || "").trim())
    .map((l) => ({ label: cleanText(l.label, 60) || "Link", url: cleanUrl(l.url) }));

  const dates = { startDate: cleanDay(body.startDate), dueDate: cleanDay(body.dueDate) };

  const data = await loadData(env);
  const { settings, clients, projects } = data;
  // The screens always send a client. A project without one waits under "No client yet".
  const client = body.clientId ? findClient(clients, body.clientId) : null;
  checkProjectName(name, client, projects);
  // A finished project from before: it only points to the folder it already has.
  const imported = body.imported ? importedFolder(body.driveFolderUrl) : null;
  const same = imported && projects.find((p) => p.driveFolderId === imported.driveFolderId || p.driveFolderUrl === imported.driveFolderUrl);
  if (same) throw new HttpError(409, `That Drive folder already belongs to ${same.name}${same.client ? ` (${same.client})` : ""}.`);
  // Library categories keep their Settings order; custom ones follow in the order given.
  const known = settings.lists.map((l) => l.name);
  const picked = [];
  for (const raw of Array.isArray(body.categories) ? body.categories : []) {
    const c = cleanCategory(raw);
    if (!c || c.toLowerCase() === GENERAL.toLowerCase()) continue;
    if (picked.some((x) => x.toLowerCase() === c.toLowerCase())) throw new HttpError(400, `The list "${c}" appears twice.`);
    picked.push(c);
  }
  const categoryNames = [GENERAL, ...known.filter((n) => picked.includes(n)), ...picked.filter((c) => !known.includes(c))];
  const custom = body.checklists && typeof body.checklists === "object" ? body.checklists : {};
  const typeOf = Object.fromEntries(categoryNames.map((c) => [c, pickType(settings, c, body.types && body.types[c])]));
  const tasks = imported ? [] : categoryNames.flatMap((c) =>
    makeTasks(c, custom[c] !== undefined ? custom[c] : typeOf[c]?.tasks || settings.lists.find((l) => l.name === c)?.tasks || [])
  );

  const project = normalizeProject({
    id: newId(),
    name,
    clientId: client?.id,
    status: imported ? "done" : STATUSES.includes(body.status) ? body.status : client?.stage === "prospect" ? "prospect" : "active",
    retainer: body.retainer,
    monthly: body.monthly,
    ...dates,
    ...imported,
    services: body.services,
    platform: PLATFORMS.includes(body.platform) ? body.platform : "",
    client: body.client,
    website,
    categories: categoryNames.map((c) => ({ name: c, owner: owners[c], type: typeOf[c]?.name || "" })),
    tasks,
    team: body.team,
    links,
    briefUrl,
    notes: body.notes,
  }, clients);
  if (project.status === "active") await signFor(env, data, project, client);
  if (body.createDrive && !imported) Object.assign(project, await makeProjectFolder(env, settings, project, client));
  await driveCall(env, "createProject", { project });
  return json(await viewOne(env, project, clients), 201);
}

function importedFolder(link) {
  const driveFolderUrl = cleanUrl(link);
  if (!/\/folders\//.test(driveFolderUrl)) throw new HttpError(400, "Paste the link to the project's folder in Google Drive.");
  return { driveFolderUrl, driveFolderId: driveFolderId(driveFolderUrl) };
}

// For a library list with types, the chosen type (or the first one). Null otherwise.
function pickType(settings, category, wanted) {
  const list = settings.lists.find((l) => l.name.toLowerCase() === String(category).toLowerCase());
  if (!list || !list.types || !list.types.length) return null;
  const w = cleanText(wanted, 40).toLowerCase();
  return list.types.find((t) => t.name.toLowerCase() === w) || list.types[0];
}

async function getProject(env, id) {
  if (!/^[A-Za-z0-9-]{6,64}$/.test(id)) throw new HttpError(400, "Bad project id.");
  const data = await loadData(env);
  const project = data.projects.find((p) => p.id === id);
  if (!project) throw new HttpError(404, "Project not found.");
  return { ...data, project };
}

function findClient(clients, id) {
  const client = clients.find((c) => c.id === id);
  if (!client) throw new HttpError(404, "That client wasn't found. Refresh the page and try again.");
  return client;
}

// The client signed: their folder leaves _prospects and the tag changes. The move comes first,
// so if it fails the tag stays and it can be tried again.
async function signClient(env, { settings, projects, version }, client) {
  if (client.stage === "client") return;
  if (version >= CLIENT_FOLDER_VERSION) {
    const clientFolderId = client.clientFolderId || projects.find((p) => p.clientId === client.id && p.clientFolderId)?.clientFolderId || "";
    await driveCall(env, "signClient", { parentId: driveFolderId(settings.driveParent), clientFolderId, client: client.folderName });
  }
  await driveCall(env, "updateProject", { id: client.id, fields: { stage: "client" } });
  client.stage = "client";
}

// Active work means the client signed. A project without a client record still moves the folder of the name on it.
async function signFor(env, data, project, client) {
  if (client) return signClient(env, data, client);
  const name = project.client || project.briefClient;
  if (project.kind === "prospect" && data.version >= CLIENT_FOLDER_VERSION && (project.clientFolderId || name)) {
    await driveCall(env, "signClient", { parentId: driveFolderId(data.settings.driveParent), clientFolderId: project.clientFolderId, client: name });
  }
}

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

// The task lists that newly picked services bring with them. A list the project already has stays as it is.
function listsForServices(project, settings, services, types, repeating) {
  const lists = [], tasks = [];
  for (const name of services) {
    const list = settings.lists.find((l) => sameName(l.name, name));
    if (!list || project.services.includes(name) || project.categories.some((c) => sameName(c.name, name))) continue;
    // A repeating list comes with each month instead.
    if (repeating.some((x) => sameName(x.name, name))) continue;
    const type = pickType(settings, list.name, types?.[list.name]);
    lists.push({ name: list.name, owner: "", type: type?.name || "" });
    // Tasks that are there already come from a save that stopped half way.
    const have = project.tasks.filter((t) => !t.month && t.category === list.name).map((t) => t.name);
    tasks.push(...makeTasks(list.name, (type?.tasks || list.tasks).filter((t) => !have.includes(t))));
  }
  return { lists, tasks };
}

async function routeUpdate(env, id, body) {
  const data = await getProject(env, id);
  const { project, projects, clients, settings } = data;
  const fields = {};
  if ("status" in body) {
    if (!STATUSES.includes(body.status)) throw new HttpError(400, "Pick Active, Prospect, On hold or Done.");
    fields.status = body.status;
    // Pausing or finishing says nothing about whether the work was signed.
    if (body.status === "active") fields.kind = "project";
    if (body.status === "prospect") fields.kind = "prospect";
  }
  if ("clientId" in body) fields.clientId = findClient(clients, body.clientId).id;
  if ("name" in body) {
    fields.name = projectName(body.name);
    // Only the dashboard changes. The folder in Drive, the brief's tab and cards already in Trello keep their names.
    if (fields.name !== project.name && project.driveFolderUrl) fields.folderName = project.folderName || project.name;
  }
  const name = fields.name ?? project.name;
  const moved = fields.clientId !== undefined && fields.clientId !== project.clientId;
  if (moved || !sameName(name, project.name)) {
    checkProjectName(name, clients.find((c) => c.id === (fields.clientId ?? project.clientId)), projects.filter((p) => p !== project));
  }
  if ("retainer" in body) fields.retainer = Boolean(body.retainer);
  if (Array.isArray(body.monthly)) fields.monthly = cleanMonthly(body.monthly);
  if ("startDate" in body) fields.startDate = cleanDay(body.startDate);
  if ("dueDate" in body) fields.dueDate = cleanDay(body.dueDate);
  if (Array.isArray(body.services)) fields.services = cleanServices(body.services);
  if ("platform" in body) fields.platform = PLATFORMS.includes(body.platform) ? body.platform : "";
  if ("website" in body) fields.website = cleanWebsite(body.website);
  if ("team" in body) fields.team = normalizeProject({ team: body.team }).team;
  if ("notes" in body) fields.notes = cleanText(body.notes, 2000);
  // A dated note from a scan, added after the ones already there.
  if (body.addScanNote) fields.scanNotes = cleanScanNotes([...project.scanNotes, { date: new Date().toISOString().slice(0, 10), text: body.addScanNote }]);
  if ("briefUrl" in body) fields.briefUrl = cleanUrl(body.briefUrl);
  if ("driveFolderUrl" in body) {
    fields.driveFolderUrl = cleanUrl(body.driveFolderUrl);
    // A new link points to another folder, so the saved id no longer fits. Scans read the id from the link.
    if (fields.driveFolderUrl !== project.driveFolderUrl) fields.driveFolderId = "";
  }
  if ("links" in body) {
    fields.links = (Array.isArray(body.links) ? body.links : [])
      .filter((l) => l && String(l.url || "").trim())
      .map((l) => ({ label: cleanText(l.label, 60) || "Link", url: cleanUrl(l.url) }));
  }
  if (body.owners && typeof body.owners === "object") {
    fields.categories = project.categories.map((c) => (c.name in body.owners ? { ...c, owner: cleanText(body.owners[c.name], 80) } : c));
    // The lists are saved under their new names, so keep the platform the old name gave.
    fields.platform ??= project.platform;
  }
  const status = fields.status ?? project.status;
  const clientId = fields.clientId ?? project.clientId;
  if (status === "active" && (status !== project.status || clientId !== project.clientId)) {
    await signFor(env, data, project, clients.find((c) => c.id === clientId));
  }
  // A new service brings its task list. A service that is taken off leaves its list and tasks on the project.
  const added = listsForServices(project, settings, fields.services || [], body.types, fields.retainer ?? project.retainer ? fields.monthly ?? project.monthly : []);
  if (added.lists.length) {
    if (added.tasks.length) await driveCall(env, "addTasks", { id, tasks: added.tasks });
    fields.categories = [...(fields.categories || project.categories), ...added.lists];
    fields.platform ??= project.platform;
  }
  const r = await driveCall(env, "updateProject", { id, fields });
  return json(await viewOne(env, r.project, clients));
}

// Hides the project. Its record stays in the data file, and Trello and Drive aren't touched.
async function routeRemoveProject(env, id) {
  await getProject(env, id);
  await driveCall(env, "updateProject", { id, fields: { removed: true } });
  return json({ ok: true });
}

// ---------- clients ----------

function clientName(value, clients) {
  const name = cleanText(value, 100).replace(/[|]/g, "-").replace(/\s+/g, " ");
  if (!name) throw new HttpError(400, "Give the client a name.");
  const taken = clients.find((c) => isClientName(c, name));
  if (taken) throw new HttpError(409, sameName(taken.name, name) ? `There is already a client named "${taken.name}".` : `${taken.name}'s Drive folder is already named "${taken.folderName}". Pick another name.`);
  return name;
}

// Makes the client's folder, or finds the one they have, and saves it on the client.
async function makeClientFolder(env, { settings, version }, client) {
  if (version < EMPTY_CLIENT_VERSION) {
    throw new HttpError(409, "That needs the new version of your Google Apps Script. Until then the folder is made with their first project.");
  }
  const r = await driveCall(env, "createClientFolder", {
    parentId: driveFolderId(settings.driveParent), client: client.folderName, clientFolderId: client.clientFolderId, prospect: client.stage === "prospect",
    topFolders: TOP_FOLDERS, clientFolders: CLIENT_FOLDERS,
  });
  const readme = await addReadme(env, client, r.id);
  return normalizeClient((await driveCall(env, "updateProject", { id: client.id, fields: { clientFolderId: r.id, clientFolderUrl: r.url, ...readme } })).project);
}

// The client is saved first, so a problem in Drive never loses what was typed.
// `folderProblem` says why there is no folder yet. The client's page has a button to try again.
async function routeCreateClient(env, body) {
  const website = cleanWebsite(body.website);
  const data = await loadData(env);
  const { clients } = data;
  const client = normalizeClient({ id: newId(), name: clientName(body.name, clients), stage: body.stage, website, contacts: body.contacts, notes: body.notes });
  await driveCall(env, "createProject", { project: { type: "client", ...client } });
  try {
    return json(await makeClientFolder(env, data, client), 201);
  } catch (e) {
    return json({ ...client, folderProblem: e.message }, 201);
  }
}

async function routeClientDrive(env, id) {
  const data = await loadData(env);
  return json(await makeClientFolder(env, data, findClient(data.clients, id)));
}

async function routeUpdateClient(env, id, body) {
  const data = await loadData(env);
  const client = findClient(data.clients, id);
  const fields = {};
  // The folder keeps its name in Drive, so a rename remembers it.
  if ("name" in body) Object.assign(fields, { name: clientName(body.name, data.clients.filter((c) => c !== client)), folderName: client.folderName });
  if ("website" in body) fields.website = cleanWebsite(body.website);
  if ("contacts" in body) fields.contacts = cleanContacts(body.contacts);
  if ("notes" in body) fields.notes = cleanText(body.notes, 2000);
  if ("stage" in body) {
    if (!["client", "prospect"].includes(body.stage)) throw new HttpError(400, "Pick Client or Prospect.");
    if (body.stage === "client") await signClient(env, data, client);
    else fields.stage = "prospect";
  }
  const r = await driveCall(env, "updateProject", { id, fields });
  return json(normalizeClient(r.project));
}

async function routeRemoveClient(env, id) {
  const { clients, projects } = await loadData(env);
  const client = findClient(clients, id);
  if (projects.some((p) => p.clientId === id)) throw new HttpError(409, `${client.name} still has projects. Move or remove them first.`);
  await driveCall(env, "updateProject", { id, fields: { removed: true } });
  return json({ ok: true });
}

async function routeDrive(env, id) {
  const { project, clients, settings } = await getProject(env, id);
  if (project.driveFolderUrl) return json(await viewOne(env, project, clients));
  const fields = await makeProjectFolder(env, settings, project, clients.find((c) => c.id === project.clientId));
  const r = await driveCall(env, "updateProject", { id, fields });
  return json(await viewOne(env, r.project, clients));
}

// Makes the client's Google Doc, or adds this project's tab to the one they already have.
async function routeCreateBrief(env, id, body) {
  const { project, projects, clients, settings } = await getProject(env, id);
  if (project.briefUrl) throw new HttpError(409, `${project.name} already has a brief link. To make a new brief, clear that link in the project settings first.`);
  const record = clients.find((c) => c.id === project.clientId);
  const client = record?.name || cleanText(body.client).replace(/\s+/g, " ");
  if (!client) throw new HttpError(400, `Pick a client for ${project.name} first.`);
  let answers;
  try { answers = cleanAnswers(body.answers); } catch (e) { throw new HttpError(400, e.message); }
  const request = { ...briefRequest(project, client, answers), parentId: driveFolderId(settings.driveParent) };
  if (record) {
    request.prospect = record.stage === "prospect";
    request.clientFolderId = record.clientFolderId;
    // The script finds the client's doc and folder by the name they were made with.
    request.client = record.briefClient || projects.find((p) => p.clientId === record.id && p.briefDocId)?.briefClient || record.folderName;
  }
  const r = await driveCall(env, "createBrief", request);
  // The client's first doc was in the trash, so the script made a new one.
  if (record?.briefDocId && record.briefDocId !== r.project.briefDocId) {
    await driveCall(env, "updateProject", { id: record.id, fields: briefFields(r.project) });
  }
  return json(await viewOne(env, r.project, clients), 201);
}

const briefFields = (x) => ({ briefDocId: x.briefDocId || "", briefTabId: x.briefTabId || "", briefClient: x.briefClient || "" });

// Makes the client's Google Doc before they have a project. Projects add their tabs to it later.
async function routeCreateClientBrief(env, id, body) {
  const data = await loadData(env);
  const { clients, briefs, settings } = data;
  let client = findClient(clients, id);
  let answers;
  try { answers = cleanAnswers(body.answers); } catch (e) { throw new HttpError(400, e.message); }
  // The brief goes in the client's folder. Without this step the script still makes one, but its link isn't saved.
  if (!client.clientFolderId) client = await makeClientFolder(env, data, client).catch(() => client);
  // A doc made from a project, or for a client of the same name that was removed, is linked to the
  // client first. The script then hands it back if it still exists, and makes a new one if not.
  const known = client.briefDocId ? null
    : briefs.find((x) => x.clientId === id) || briefs.find((x) => clientKey(x.briefClient) === clientKey(client.folderName));
  if (known) await driveCall(env, "updateProject", { id, fields: briefFields(known) });
  try {
    const r = await driveCall(env, "createBrief", { ...clientBriefRequest(client, answers), parentId: driveFolderId(settings.driveParent) });
    return json({ client: normalizeClient(r.project), found: Boolean(known) && known.briefDocId === r.project.briefDocId }, 201);
  } catch (e) {
    if (known) await driveCall(env, "updateProject", { id, fields: briefFields({}) }).catch(() => null);
    throw e;
  }
}

// Copies one dated note to the brief's Notes tab.
async function routeAddBriefNote(env, id, body) {
  const { project, clients } = await getProject(env, id);
  const note = project.scanNotes.find((n) => n.date === body.date && n.text === body.text);
  if (!note) throw new HttpError(404, "That note wasn't found. Refresh the page and try again.");
  if (!project.briefDocId) throw new HttpError(409, "Create the brief from Clients and Projects first.");
  const r = await driveCall(env, "addBriefNote", { id, date: note.date, text: note.text, row: [shownDate(note.date) || note.date, note.text, "Dashboard"] });
  return json(await viewOne(env, r.project, clients));
}

// Saves a list (name + steps) to the Settings library so new projects can use it.
// A library list with the same name gets its steps replaced.
async function routeSaveToLibrary(env, body) {
  const name = cleanCategory(body.name);
  if (!name) throw new HttpError(400, "Give the list a name.");
  const tasks = asLines(body.tasks);
  const { settings } = await loadData(env);
  const lists = settings.lists.map((l) => ({ ...l }));
  const existing = lists.find((l) => l.name.toLowerCase() === name.toLowerCase());
  const type = cleanText(body.type, 40);
  if (existing && existing.types && existing.types.length) {
    // A list with types: update only the type this project uses (or add it).
    const types = existing.types.map((t) => ({ ...t }));
    const t = types.find((x) => x.name.toLowerCase() === (type || types[0].name).toLowerCase());
    if (t) t.tasks = tasks; else types.push({ name: type, tasks });
    existing.types = types;
  } else if (existing) existing.tasks = tasks;
  else lists.push({ name, tasks });
  const next = validateSettings({ ...settings, lists });
  await driveCall(env, "saveSettings", { settings: next });
  return json({ settings: next, replaced: Boolean(existing) });
}

async function routeAddTasks(env, id, body) {
  const { project, clients, settings } = await getProject(env, id);
  const category = cleanCategory(body.category);
  if (!category) throw new HttpError(400, "Pick a category.");
  const month = body.month ? hasMonth(project, body.month).month : "";
  const tasks = makeTasks(category, body.names ?? body.name).map((t) => (month ? { ...t, month } : t));
  if (!tasks.length) throw new HttpError(400, "Type a task first.");
  if (!month && !project.categories.some((c) => c.name === category)) {
    const type = body.type ? pickType(settings, category, body.type)?.name || "" : "";
    // A list from Settings is also a service. The team's own one-off lists aren't.
    const isService = settings.lists.some((l) => sameName(l.name, category));
    const services = isService ? cleanServices([...project.services, category]) : project.services;
    await driveCall(env, "updateProject", { id, fields: { platform: project.platform, services, categories: [...project.categories, { name: category, owner: "", type }] } });
  }
  const r = await driveCall(env, "addTasks", { id, tasks });
  if (body.trello) {
    await sendTasks(env, normalizeProject(r.project, clients), tasks);
    const fresh = await getProject(env, id);
    return json(await viewOne(env, fresh.project, clients), 201);
  }
  return json(await viewOne(env, r.project, clients), 201);
}

async function routeUpdateTask(env, id, taskId, body, site) {
  const { project, clients, alerts } = await getProject(env, id);
  const task = project.tasks.find((t) => t.id === taskId);
  if (!task) throw new HttpError(404, "Task not found.");
  const fields = {};
  if ("name" in body) {
    fields.name = cleanText(body.name, 300);
    if (!fields.name) throw new HttpError(400, "Task name can't be empty.");
  }
  if ("done" in body) {
    fields.done = Boolean(body.done);
    fields.doneAt = fields.done ? new Date().toISOString() : "";
    // Keep the Trello card in step with the dashboard.
    if (task.trelloCardId) {
      await trello(env, "PUT", `/cards/${task.trelloCardId}`, { dueComplete: fields.done }).catch(() => null);
    }
  }
  const r = await driveCall(env, "updateTasks", { id, updates: [{ taskId, fields }] });
  const view = await viewOne(env, r.project, clients);
  if (fields.done) await quietly(alertFinished(env, alerts, [view], site));
  return json(view);
}

async function routeDeleteTask(env, id, taskId) {
  const { project, clients } = await getProject(env, id);
  const task = project.tasks.find((t) => t.id === taskId);
  // Deleting a task also deletes its Trello card for good. A card that is already
  // gone from Trello is fine; any other Trello error stops here so the task is kept
  // and the delete can be tried again.
  if (task?.trelloCardId) {
    try {
      await trello(env, "DELETE", `/cards/${task.trelloCardId}`);
    } catch (e) {
      if (e.trelloStatus !== 404) throw new HttpError(502, `Couldn't delete the Trello card, so the task was kept. ${e.message}`);
    }
  }
  const r = await driveCall(env, "deleteTask", { id, taskId });
  return json(await viewOne(env, r.project, clients));
}

// Deletes many tasks with their Trello cards. `gone` has the ids that were deleted; a task whose card can't be deleted is kept.
async function deleteTasks(env, id, tasks) {
  const gone = [];
  let error = "";
  for (let i = 0; i < tasks.length; i += 5) {
    await Promise.all(tasks.slice(i, i + 5).map(async (t) => {
      try {
        if (t.trelloCardId) await trello(env, "DELETE", `/cards/${t.trelloCardId}`);
        gone.push(t.id);
      } catch (e) {
        if (e.trelloStatus === 404) gone.push(t.id);
        else error = e.message;
      }
    }));
  }
  // The Apps Script deletes one task per call, which is slow for a long list. Marking them
  // removed takes one call, and a removed task is never read again.
  if (gone.length) await driveCall(env, "updateTasks", { id, updates: gone.map((taskId) => ({ taskId, fields: { removed: true } })) });
  return { gone, error };
}

// Removes a whole list from a project, with its tasks and their Trello cards. A task whose
// card can't be deleted is kept, and so is the list, so the removal can be tried again.
// The service of the same name goes too, so picking it again brings the list back.
async function routeRemoveList(env, id, body) {
  const { project, clients } = await getProject(env, id);
  const name = cleanCategory(body.name);
  if (name === GENERAL) throw new HttpError(400, "General is on every project, so it can't be removed.");
  const tasks = project.tasks.filter((t) => !t.month && t.category === name);
  if (!tasks.length && !project.categories.some((c) => c.name === name)) throw new HttpError(404, "That list isn't on this project.");

  const { gone, error } = await deleteTasks(env, id, tasks);
  const kept = tasks.length - gone.length;
  if (!kept) {
    await driveCall(env, "updateProject", { id, fields: { platform: project.platform, services: project.services.filter((x) => !sameName(x, name)), categories: project.categories.filter((c) => c.name !== name) } });
  }
  const fresh = await getProject(env, id);
  return json({
    project: await viewOne(env, fresh.project, clients),
    error: kept ? `Couldn't delete ${kept} Trello card${kept > 1 ? "s" : ""}, so ${kept > 1 ? "those tasks were" : "that task was"} kept. Try removing the list again. ${error}` : "",
  });
}

async function routeSendToTrello(env, id, body) {
  const { project, clients } = await getProject(env, id);
  const wanted = new Set(Array.isArray(body.taskIds) ? body.taskIds : []);
  const tasks = project.tasks.filter((t) => wanted.has(t.id) && !t.trelloCardId);
  if (tasks.length > MAX_TRELLO_PER_CALL) throw new HttpError(400, `Send at most ${MAX_TRELLO_PER_CALL} tasks at a time.`);
  if (!tasks.length) return json(await viewOne(env, project, clients));

  await sendTasks(env, project, tasks);
  const fresh = await getProject(env, id);
  return json(await viewOne(env, fresh.project, clients));
}

// Creates one Backlog card per task and remembers the card on the task.
async function sendTasks(env, project, tasks) {
  const list = await findBacklogList(env);
  const updates = [];
  try {
    for (const t of tasks) {
      const card = await trello(env, "POST", "/cards", { idList: list.id, name: cardTitle(project, t), desc: cardDescription(project, t), pos: "bottom", dueComplete: t.done || undefined });
      updates.push({ taskId: t.id, fields: { trelloCardId: card.id, trelloUrl: card.shortUrl || card.url || "" } });
    }
  } finally {
    // Save whatever was created, even if a later card failed, so nothing is sent twice.
    if (updates.length) await driveCall(env, "updateTasks", { id: project.id, updates });
  }
}

// ---------- monthly retainers ----------

function hasMonth(project, month) {
  const found = project.months.find((m) => m.month === month && !m.removed);
  if (!found) throw new HttpError(404, "That month isn't on this project. Refresh the page and try again.");
  return found;
}

// Adds a month to a retainer: its tasks, a folder in the project's Drive folder, and a tab in the brief.
// Asked again for the same month it only makes the folder or tab that is still missing, so nothing is
// doubled. A folder or tab that fails doesn't undo the tasks; `problems` says what to try again.
async function routeAddMonth(env, id, body) {
  const { project, clients, settings, version } = await getProject(env, id);
  const month = String(body.month || "");
  if (!isMonth(month)) throw new HttpError(400, "Pick a month.");
  const label = monthLabel(month);
  const problems = [];
  const before = project.months.find((m) => m.month === month);
  const isNew = !before || before.removed;
  const entry = isNew ? { month, turn: before ? before.turn + 1 : 0, removed: false, folderUrl: before?.folderUrl || "", tabId: before?.tabId || "", tabDocId: before?.tabDocId || "" } : { ...before };

  if (isNew) {
    if (!project.retainer) throw new HttpError(409, `${project.name} isn't a monthly retainer. Tick Monthly retainer in the project settings first.`);
    const problem = monthlyProblem(project.monthly, settings.lists);
    if (problem) throw new HttpError(409, `${problem}. Pick the lists that repeat in the settings of ${project.name}.`);
    // Tasks that are there already come from a try that stopped half way.
    const tasks = monthTasks(entry, monthlySteps(project.monthly, settings.lists).found).filter((t) => !project.tasks.some((x) => x.id === t.id));
    if (tasks.length) await driveCall(env, "addTasks", { id, tasks });
  }
  let madeFolder = false;
  if (!entry.folderUrl && (project.driveFolderId || project.driveFolderUrl)) {
    try {
      const parentId = project.driveFolderId || driveFolderId(project.driveFolderUrl);
      entry.folderUrl = (await driveCall(env, "createFolder", { parentId, name: monthFolder(month) })).url;
      madeFolder = true;
    } catch (e) { problems.push(`The ${label} folder wasn't made. ${e.message}`); }
  }
  let saved = project;
  if (isNew || madeFolder) {
    const months = [...project.months.filter((m) => m.month !== month), entry];
    saved = (await driveCall(env, "updateProject", { id, fields: { months } })).project;
  }
  if (!hasTab(project, entry) && project.briefDocId && project.briefTabId) {
    if (version < MONTH_TAB_VERSION) problems.push("The brief has no tab for this month yet. That needs the new version of your Google Apps Script.");
    else {
      try { saved = (await driveCall(env, "addBriefMonth", { id, month, tab: monthTab(label) })).project; }
      catch (e) { problems.push(`The brief tab wasn't added. ${e.message}`); }
    }
  }
  return json({ project: await viewOne(env, saved, clients), problems }, isNew ? 201 : 200);
}

// Takes a month off: its tasks and their Trello cards. The Drive folder and brief tab hold the team's work, so they stay.
async function routeRemoveMonth(env, id, month) {
  const { project, clients } = await getProject(env, id);
  hasMonth(project, month);
  const tasks = project.tasks.filter((t) => t.month === month);
  const { gone, error } = await deleteTasks(env, id, tasks);
  const kept = tasks.length - gone.length;
  if (!kept) await driveCall(env, "updateProject", { id, fields: { months: project.months.map((m) => (m.month === month ? { ...m, removed: true } : m)) } });
  const fresh = await getProject(env, id);
  return json({
    project: await viewOne(env, fresh.project, clients),
    error: kept ? `Couldn't delete ${kept} Trello card${kept > 1 ? "s" : ""}, so ${kept > 1 ? "those tasks were" : "that task was"} kept. Try removing the month again. ${error}` : "",
  });
}

// ---------- scans from Seekr and Supertool ----------

async function routeProjectList(env) {
  const { projects } = await loadData(env);
  return json({ projects: projects.map(projectSummary) });
}

function projectFolderId(project) {
  if (!project.driveFolderId && !project.driveFolderUrl) throw new HttpError(409, `${project.name} has no Drive folder yet.`);
  try {
    return project.driveFolderId || driveFolderId(project.driveFolderUrl);
  } catch {
    throw new HttpError(409, `The Drive link on ${project.name} isn't a link to a Drive folder.`);
  }
}

// Saves a Supertool proposal as a PDF: in its project, or in _outreach by partner and month.
// The PDF is fetched here because it can be larger than a request to Vercel may be.
async function routeSaveProposal(env, body, request, site) {
  const id = String(body.proposalId || "");
  if (!/^[\w-]{1,64}$/.test(id)) throw new HttpError(400, "Which proposal?");
  let folderId, path;
  const now = new Date();
  if (body.projectId) {
    folderId = projectFolderId((await getProject(env, String(body.projectId))).project);
    path = PROPOSALS_FOLDER;
  } else {
    folderId = driveFolderId((await loadData(env)).settings.driveParent);
    if (!folderId) throw new HttpError(409, "Add the Drive parent folder in the Clients and Projects settings first.");
    path = `${OUTREACH_FOLDER}/${cleanFileName(body.partner, 100) || "No partner"}/${monthFolder(manilaTime(now).slice(0, 7))}`;
  }
  const session = (request.headers.get("cookie") || "").match(/(?:^|;\s*)(overseer_session=[^;]+)/)?.[1] || "";
  let res;
  try {
    res = await fetch(`${site}/supertool/api/proposals/${id}/pdf`, { headers: { cookie: session }, redirect: "manual" });
  } catch {
    throw new HttpError(502, "Could not reach Audits and Proposals to make the PDF. Try again.");
  }
  if (!res.ok || !(res.headers.get("content-type") || "").startsWith("application/pdf")) {
    throw new HttpError(502, (await res.json().catch(() => null))?.error || "Audits and Proposals didn't make the PDF. Try again.");
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  const given = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") || "")?.[1];
  // Every save is kept, so the date and time tell the versions apart.
  const name = `${manilaTime(now).replace(":", "")} ${cleanFileName(given) || "Proposal.pdf"}`;
  const r = await driveCall(env, "saveFile", { folderId, path, name, mimeType: "application/pdf", data: bytes.toString("base64") });
  return json({ folderUrl: r.folderUrl, fileUrl: r.fileUrl }, 201);
}

/** "2026-12-30 23:51" */
const manilaTime = (date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila", dateStyle: "short", timeStyle: "short" }).format(date);

// One file of a report. The body is the file itself; the server puts it in Drive.
async function routeScanFile(env, id, request, params) {
  const folder = SCAN_FOLDERS[params.get("tool")];
  if (!folder) throw new HttpError(400, "Unknown tool.");
  const run = cleanFileName(params.get("folder"), 120);
  const name = cleanFileName(params.get("name"));
  const mimeType = fileType(name);
  if (!run || !mimeType) throw new HttpError(400, "Only PDF, CSV and JSON reports can be saved.");
  const bytes = Buffer.from(await request.arrayBuffer());
  if (!bytes.length) throw new HttpError(400, "The file is empty.");
  if (bytes.length > MAX_FILE_BYTES) throw new HttpError(413, `${name} is too large to save to Drive.`);
  const folderId = projectFolderId((await getProject(env, id)).project);
  const r = await driveCall(env, "saveFile", { folderId, path: `${folder}/${run}`, name, mimeType, data: bytes.toString("base64") });
  return json({ folderUrl: r.folderUrl, fileUrl: r.fileUrl }, 201);
}

const qaView = (view) => ({ project: projectSummary(view), tasks: view.tasks.filter((t) => t.source) });

async function routeQaTasks(env, id) {
  const { project, clients } = await getProject(env, id);
  return json(qaView(await viewOne(env, project, clients)));
}

// Adds the picked problems from a Seekr report as tasks in the QA list.
async function routeAddQaTasks(env, id, body) {
  const { project, clients } = await getProject(env, id);
  const site = cleanText(body.site);
  const link = cleanUrl(body.link);
  const tasks = [];
  for (const item of Array.isArray(body.items) ? body.items.slice(0, 200) : []) {
    const source = cleanSource({ tool: "seekr", site, key: item?.key });
    const name = cleanText(item?.name, 300);
    if (!source || !name || alreadyAdded([...project.tasks, ...tasks], source, cleanText(body.scannedAt, 40))) continue;
    tasks.push({ ...makeTasks(QA_LIST, [name])[0], link, source });
  }
  if (body.trello && tasks.length > MAX_TRELLO_PER_CALL) throw new HttpError(400, `Add at most ${MAX_TRELLO_PER_CALL} tasks to Trello at a time.`);
  if (!tasks.length) return json({ ...qaView(await viewOne(env, project, clients)), added: 0 });
  if (!project.categories.some((c) => c.name === QA_LIST)) {
    await driveCall(env, "updateProject", { id, fields: { platform: project.platform, services: project.services, categories: [...project.categories, { name: QA_LIST, owner: "", type: "" }] } });
  }
  const r = await driveCall(env, "addTasks", { id, tasks });
  let saved = r.project;
  let trelloError = "";
  if (body.trello) {
    // The tasks are saved by now, so a Trello problem is reported without hiding that.
    try { await sendTasks(env, normalizeProject(saved, clients), tasks); } catch (e) { trelloError = e.message; }
    saved = (await getProject(env, id)).project;
  }
  return json({ ...qaView(await viewOne(env, saved, clients)), added: tasks.length, trelloError }, 201);
}

export async function handle(request, env) {
  try {
    const url = new URL(request.url);
    // The dashboard is served under /dashboard on the Overseer domain; routes match without it.
    const path = url.pathname.replace(/\/+$/, "").replace(/^\/dashboard(?=\/)/, "");
    if (!path.startsWith("/api")) return json({ error: "Not found" }, 404);
    // Sign in is the shared Overseer login, checked by proxy.js before any request gets here.

    const method = request.method.toUpperCase();
    // Where links in alerts lead: the home app's address, which people are logged in to.
    const site = (env.OVERSEER_URL || url.origin).replace(/\/+$/, "");
    if (path === "/api/cron/alerts" && method === "GET") return await routeCron(request, env, site);
    if (path === "/api/setup" && method === "GET") return await routeSetup(env);
    requireEnv(env, NEEDED_ENV);
    const upload = path.match(/^\/api\/projects\/([^/]+)\/scan-files$/);
    if (upload && method === "POST") return await routeScanFile(env, upload[1], request, url.searchParams);
    const body = ["POST", "PUT", "PATCH"].includes(method) ? await request.json().catch(() => ({})) : {};

    if (path === "/api/dashboard" && method === "GET") return await routeDashboard(env, site);
    if (path === "/api/settings" && method === "PUT") return await routeSaveSettings(env, body);
    if (path === "/api/alerts" && method === "PUT") return await routeSaveAlerts(env, body);
    if (path === "/api/alerts/test" && method === "POST") return await routeTestAlert(env, body);
    if (path === "/api/projects" && method === "GET") return await routeProjectList(env);
    if (path === "/api/projects" && method === "POST") return await routeCreate(env, body);
    if (path === "/api/proposals" && method === "POST") return await routeSaveProposal(env, body, request, site);
    if (path === "/api/library" && method === "POST") return await routeSaveToLibrary(env, body);

    if (path === "/api/checklists/add-to-projects" && method === "POST") return await routeAddToProjects(env, body);

    if (path === "/api/clients" && method === "POST") return await routeCreateClient(env, body);

    let m = path.match(/^\/api\/clients\/([^/]+)$/);
    if (m && method === "PATCH") return await routeUpdateClient(env, m[1], body);
    if (m && method === "DELETE") return await routeRemoveClient(env, m[1]);
    m = path.match(/^\/api\/clients\/([^/]+)\/drive$/);
    if (m && method === "POST") return await routeClientDrive(env, m[1]);
    m = path.match(/^\/api\/clients\/([^/]+)\/brief$/);
    if (m && method === "POST") return await routeCreateClientBrief(env, m[1], body);
    m = path.match(/^\/api\/projects\/([^/]+)$/);
    if (m && method === "PATCH") return await routeUpdate(env, m[1], body);
    if (m && method === "DELETE") return await routeRemoveProject(env, m[1]);
    m = path.match(/^\/api\/projects\/([^/]+)\/drive$/);
    if (m && method === "POST") return await routeDrive(env, m[1]);
    m = path.match(/^\/api\/projects\/([^/]+)\/brief$/);
    if (m && method === "POST") return await routeCreateBrief(env, m[1], body);
    m = path.match(/^\/api\/projects\/([^/]+)\/brief\/notes$/);
    if (m && method === "POST") return await routeAddBriefNote(env, m[1], body);
    m = path.match(/^\/api\/projects\/([^/]+)\/tasks$/);
    if (m && method === "POST") return await routeAddTasks(env, m[1], body);
    m = path.match(/^\/api\/projects\/([^/]+)\/lists\/remove$/);
    if (m && method === "POST") return await routeRemoveList(env, m[1], body);
    m = path.match(/^\/api\/projects\/([^/]+)\/months$/);
    if (m && method === "POST") return await routeAddMonth(env, m[1], body);
    m = path.match(/^\/api\/projects\/([^/]+)\/months\/([^/]+)$/);
    if (m && method === "DELETE") return await routeRemoveMonth(env, m[1], m[2]);
    m = path.match(/^\/api\/projects\/([^/]+)\/qa$/);
    if (m && method === "GET") return await routeQaTasks(env, m[1]);
    if (m && method === "POST") return await routeAddQaTasks(env, m[1], body);
    m = path.match(/^\/api\/projects\/([^/]+)\/trello$/);
    if (m && method === "POST") return await routeSendToTrello(env, m[1], body);
    m = path.match(/^\/api\/projects\/([^/]+)\/tasks\/([^/]+)$/);
    if (m && method === "PATCH") return await routeUpdateTask(env, m[1], m[2], body, site);
    if (m && method === "DELETE") return await routeDeleteTask(env, m[1], m[2]);

    return json({ error: "Not found" }, 404);
  } catch (err) {
    const status = Number.isInteger(err?.status) ? err.status : 500;
    return json({ error: err.message || "Something went wrong." }, status);
  }
}

// Exported for tests.
export const _internal = { validateSettings, normalizeProject, buildView, defaultSettings, cardTitle };
