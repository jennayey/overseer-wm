// Runs the real Code.gs against a fake Google Drive, through the API. No network needed.
// Usage: node test/test-folders.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { findClients } from "../lib/clients.js";
import { handle } from "../lib/core.js";
import { README_NAME, readmeText } from "@overseer/dashboard-kit/drive-folders.js";

// ---- fake Google Drive ----
const all = new Map(), files = new Map(), made = [], props = {};
let n = 0, locked = false;
const iter = (list) => { const l = [...list]; return { hasNext: () => l.length > 0, next: () => l.shift() }; };
function folder(name, parent = null) {
  const id = `folder-${String(++n).padStart(6, "0")}`;
  const kids = () => [...all.values()].filter((x) => x.parent === f);
  const f = {
    name, parent, getId: () => id, getName: () => f.name, isTrashed: () => Boolean(f.trashed), getUrl: () => `https://drive.google.com/drive/folders/${id}`,
    getParents: () => iter(f.parent ? [f.parent] : []), getFolders: () => iter(kids()), getFoldersByName: (x) => iter(kids().filter((k) => k.name === x)),
    createFolder: (x) => { assert.ok(locked, "folders are only made while holding the lock"); return folder(x, f); },
    moveTo: (x) => { f.parent = x; },
    createFile: (blob) => { made.push(path(f) + blob.name); files.set(path(f) + blob.name, blob); return { getUrl: () => "https://drive.google.com/file/d/1" }; },
  };
  all.set(id, f);
  return f;
}
const path = (f) => (f.parent ? path(f.parent) + f.name + "/" : "");
const tree = () => [...all.values()].map(path).filter(Boolean).sort();
const root = folder("root");
let asked, data = "{}", oldScript = false, broken = "";
const google = {
  DriveApp: {
    getRootFolder: () => root, getFolderById: (id) => { if (!all.has(id)) throw new Error("no folder"); return all.get(id); },
    getFilesByName: () => iter([]), getFileById: () => dataFile, createFile: () => dataFile,
  },
  LockService: { getScriptLock: () => ({ waitLock() { assert.ok(!locked, "no lock inside a lock"); locked = true; }, releaseLock() { locked = false; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k], setProperty: (k, v) => { props[k] = v; } }) },
  ContentService: { MimeType: { JSON: "json" }, createTextOutput: (text) => ({ setMimeType: () => text }) },
  Session: { getScriptTimeZone: () => "Asia/Manila" },
  Utilities: {
    formatDate: (d, timeZone) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit" }).format(d),
    base64Decode: (x) => Buffer.from(x, "base64").toString(), newBlob: (text, type, name) => ({ text, type, name }),
  },
};
const dataFile = { getId: () => "data", isTrashed: () => false, getBlob: () => ({ getDataAsString: () => data }), setContent: (t) => { data = t; } };
vm.createContext(google);
vm.runInContext(readFileSync(new URL("../../../packages/drive/apps-script/Code.gs", import.meta.url), "utf8").replace("PASTE_A_LONG_RANDOM_SECRET_HERE", "s3cret"), google);

globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  if (u.pathname.startsWith("/supertool/")) {
    asked = { url, cookie: opts.headers.cookie };
    if (url.includes("gone")) return new Response('{"error":"This proposal does not exist."}', { status: 404 });
    return new Response("%PDF", { headers: { "content-type": "application/pdf", "content-disposition": 'attachment; filename="Kip-Proposal.pdf"' } });
  }
  if (u.hostname === "script.google.com") {
    const { action } = JSON.parse(opts.body);
    if (action === broken) return new Response('{"ok":false,"error":"Google is busy"}');
    const answer = google.doPost({ postData: { contents: opts.body } });
    return new Response(oldScript && action === "getData" ? JSON.stringify({ ...JSON.parse(answer), version: 7 }) : answer);
  }
  return new Response(JSON.stringify(/(cards|lists)$/.test(u.pathname) ? [] : { id: "b", name: "Board", url: "https://trello.com/b/x" }));
};
const env = { TRELLO_KEY: "k", TRELLO_TOKEN: "t", TRELLO_BOARD_ID: "x", DRIVE_SCRIPT_URL: "https://script.google.com/macros/s/x/exec", DRIVE_SECRET: "s3cret" };
const call = async (method, url, body) => {
  const res = await handle(new Request(`http://localhost/api${url}`, { method, headers: { "content-type": "application/json" }, body: body && JSON.stringify(body) }), env);
  return { status: res.status, data: await res.json() };
};
const add = async (name, client, status) => {
  const r = await call("POST", "/projects", { name, client, status, createDrive: true });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data;
};
const where = (p) => path(all.get(p.driveFolderId));
const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).format(new Date());

// a prospect: the whole layout, inside _prospects
const pitch = await add("New site", "Maple  Dental", "prospect");
const base = `_prospects/Maple Dental/`, home = `${base}${month} New site/`;
assert.deepEqual(tree(), [
  "_archive/", "_outreach/", "_prospects/", "_team/", base, `${base}Brand/`, home,
  `${home}00 Documentation/`, `${home}00 Documentation/Proposals/`, `${home}00 Documentation/SOW/`, `${home}01 Client files/`,
  `${home}02 Research and audits/`, `${home}03 Design and assets/`, `${home}04 Website Content (Blogs and Copy)/`, `${home}05 QA/`, `${home}06 Handoff/`,
].sort());

// the same client in other capitals keeps one folder
const seo = await add("SEO", "maple dental", "prospect");
assert.equal(seo.clientFolderId, pitch.clientFolderId);

// scans land in the folders the layout already has
const before = tree().length;
const save = (tool) => handle(new Request(`http://localhost/api/projects/${pitch.id}/scan-files?${new URLSearchParams({ tool, folder: "run", name: "r.csv" })}`, { method: "POST", body: "a,b" }), env);
assert.equal((await save("seekr")).status, 201);
assert.equal((await save("supertool")).status, 201);
assert.deepEqual([...files.keys()], [`${home}05 QA/run/r.csv`, `${home}02 Research and audits/run/r.csv`]);
assert.equal(tree().length, before + 2);

// signing moves the client's folder to the top and keeps every id
let r = await call("PATCH", `/projects/${pitch.id}`, { status: "active" });
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.deepEqual([r.data.driveFolderUrl, r.data.clientFolderId], [pitch.driveFolderUrl, pitch.clientFolderId]);
assert.equal(where(pitch), `Maple Dental/${month} New site/`);
assert.equal(where(seo), `Maple Dental/${month} SEO/`);
// the client's other prospect: nothing left to move
r = await call("PATCH", `/projects/${seo.id}`, { status: "active" });
assert.equal(r.status, 200);
assert.equal(where(seo), `Maple Dental/${month} SEO/`);

// a new pitch for a signed client stays with the client
assert.equal(where(await add("Ads", "Maple Dental", "prospect")), `Maple Dental/${month} Ads/`);

// a signed project for a client still in _prospects moves them out
const oak = await add("Oak pitch", "Oak", "prospect");
await add("Oak site", "Oak", "active");
assert.equal(where(oak), `Oak/${month} Oak pitch/`);

// two folders for one client: nothing moves, the tag stays, and the message says what to do
const elm = await add("Elm pitch", "Elm", "prospect");
const twin = folder("ELM", root);
r = await call("PATCH", `/projects/${elm.id}`, { status: "active" });
assert.equal(r.status, 502);
assert.match(r.data.error, /Merge them in Drive/);
assert.match(where(elm), /^_prospects\//);
all.delete(twin.getId());
assert.equal((await call("PATCH", `/projects/${elm.id}`, { status: "active" })).status, 200);
assert.match(where(elm), /^Elm\//);

// a folder someone archived by hand stays there
const ash = await add("Ash pitch", "Ash", "prospect");
all.get(ash.clientFolderId).moveTo(root.getFoldersByName("_archive").next());
assert.equal((await call("PATCH", `/projects/${ash.id}`, { status: "active" })).status, 200);
assert.match(where(ash), /^_archive\/Ash\//);

// an entry with an old folder: it isn't touched, and scans still save
const old = folder("Old project", root); folder("01 Brief", old);
r = await call("POST", "/projects", { name: "Old project", status: "prospect" });
await call("PATCH", `/projects/${r.data.id}`, { driveFolderUrl: old.getUrl() });
assert.equal((await handle(new Request(`http://localhost/api/projects/${r.data.id}/scan-files?tool=seekr&folder=run&name=r.csv`, { method: "POST", body: "a" }), env)).status, 201);
assert.ok(files.has("Old project/05 QA/run/r.csv"));
assert.equal((await call("PATCH", `/projects/${r.data.id}`, { status: "active" })).status, 200);
assert.equal(path(old), "Old project/");

// a slash in a project name doesn't make an extra folder
assert.equal(all.get((await add("Web/SEO", "Fir", "active")).driveFolderId).name, `${month} Web/SEO`);
// ---- clients ----
const client = async (body) => {
  const x = await call("POST", "/clients", body);
  assert.equal(x.status, 201, JSON.stringify(x.data));
  return x.data;
};
const project = async (clientId, name, more = {}) => {
  const x = await call("POST", "/projects", { clientId, name, createDrive: true, ...more });
  assert.equal(x.status, 201, JSON.stringify(x.data));
  return x.data;
};
const seen = async (id) => (await call("GET", "/dashboard")).data.clients.find((c) => c.id === id);

const yew = await client({ name: "Yew  Bakery", stage: "prospect", website: "yew.example", contacts: [{ name: "Sam", role: "Owner", email: "sam@yew.example" }, { name: " " }] });
assert.deepEqual([yew.name, yew.website, yew.contacts.length], ["Yew Bakery", "https://yew.example", 1]);
assert.equal((await call("POST", "/clients", { name: "yew bakery" })).status, 409);
assert.equal((await call("POST", "/clients", { name: " " })).status, 400);
let list = (await call("GET", "/projects")).data.projects;
assert.ok(!list.some((p) => p.id === yew.id), "clients aren't in the projects list");
assert.equal((await call("PATCH", `/projects/${yew.id}`, { notes: "x" })).status, 404);

// a prospect's project starts as Prospect and waits in _prospects; it uses the client's website
const site = await project(yew.id, "Website");
assert.equal(site.status, "prospect");
assert.equal(where(site), `_prospects/Yew Bakery/${month} Website/`);
list = (await call("GET", "/projects")).data.projects;
assert.deepEqual(list.filter((p) => p.id === site.id).map((p) => [p.client, p.website, p.kind]), [["Yew Bakery", "https://yew.example", "prospect"]]);
assert.equal((await call("POST", "/projects", { clientId: yew.id, name: "website" })).status, 409);

// a rename keeps using the same folder, and nobody else can take the old name
r = await call("PATCH", `/clients/${yew.id}`, { name: "Yew & Co" });
assert.deepEqual([r.status, r.data.name, r.data.folderName], [200, "Yew & Co", "Yew Bakery"]);
assert.equal((await call("POST", "/clients", { name: "Yew Bakery" })).status, 409);
const ads = await project(yew.id, "Ads", { retainer: true, startDate: "2027-01-05" });
assert.deepEqual([ads.clientFolderId, ads.client, ads.retainer, ads.startDate], [site.clientFolderId, "Yew & Co", true, "2027-01-05"]);
assert.equal((await call("PATCH", `/projects/${ads.id}`, { dueDate: "soon" })).status, 400);

// on hold and done don't sign the client, active does and moves the folder
await call("PATCH", `/projects/${ads.id}`, { status: "on hold" });
assert.equal((await seen(yew.id)).stage, "prospect");
r = await call("PATCH", `/projects/${site.id}`, { status: "active" });
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.equal((await seen(yew.id)).stage, "client");
assert.equal(where(site), `Yew Bakery/${month} Website/`);
// a new pitch for a signed client can be a prospect, and stays with the client
const pitch2 = await project(yew.id, "App", { status: "prospect" });
assert.deepEqual([pitch2.status, where(pitch2)], ["prospect", `Yew Bakery/${month} App/`]);

// two clients can have the same project name; an active project signs a new prospect
const zen = await client({ name: "Zen", stage: "prospect" });
assert.equal(where(await project(zen.id, "Website", { status: "active" })), `Zen/${month} Website/`);
assert.equal((await seen(zen.id)).stage, "client");
// the tag can also be changed on the client
const kip = await client({ name: "Kip", stage: "prospect" });
const kipSite = await project(kip.id, "Site");
await call("PATCH", `/clients/${kip.id}`, { stage: "client" });
assert.equal(where(kipSite), `Kip/${month} Site/`);
assert.equal((await call("DELETE", `/clients/${kip.id}`)).status, 409, "a client with projects stays");

// ---- the README in a client's folder ----
assert.ok(!/undefined|\u2014/.test(readmeText()), "every folder has a note");
const readmes = (name) => made.filter((x) => x.endsWith(`${name}/${README_NAME}`)).length;
const readmeA = await client({ name: "Fern", stage: "client" });
assert.equal(readmes("Fern"), 1);
assert.equal(files.get(`Fern/${README_NAME}`).text, readmeText());
await project(readmeA.id, "One");
await project(readmeA.id, "Two");
assert.equal(readmes("Fern"), 1, "more projects don't add another README");
// a README that can't be saved stops nothing, and comes with the next project
broken = "saveFile";
const readmeB = await client({ name: "Reed", stage: "client" });
assert.ok(readmeB.clientFolderId && !readmeB.folderProblem);
broken = "";
assert.equal(readmes("Reed"), 0);
await project(readmeB.id, "One");
assert.equal(readmes("Reed"), 1);

// ---- proposals from Supertool ----
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila", dateStyle: "short" }).format(new Date());
const saveProposal = async (body) => {
  const res = await handle(new Request("http://localhost/dashboard/api/proposals", { method: "POST", headers: { "content-type": "application/json", cookie: "other=1; overseer_session=abc" }, body: JSON.stringify(body) }), env);
  return { status: res.status, data: await res.json() };
};
r = await saveProposal({ proposalId: "p1", projectId: kipSite.id });
assert.equal(r.status, 201, JSON.stringify(r.data));
assert.deepEqual(asked, { url: "http://localhost/supertool/api/proposals/p1/pdf", cookie: "overseer_session=abc" }, "only the login cookie is passed on");
assert.match(made.at(-1), new RegExp(`^Kip/${month} Site/00 Documentation/Proposals/${today} \\d{4} Kip-Proposal\\.pdf$`));
r = await saveProposal({ proposalId: "p1", projectId: "" });
assert.equal(r.status, 409, "no parent folder in Settings");
const dataBefore = data;
data = JSON.stringify({ ...JSON.parse(data), settings: { ...JSON.parse(data).settings, driveParent: root.getUrl() } });
r = await saveProposal({ proposalId: "p1", partner: "A/B Partners" });
assert.equal(r.status, 201, JSON.stringify(r.data));
assert.match(made.at(-1), new RegExp(`^_outreach/A-B Partners/${month} [A-Z][a-z]+/${today} \\d{4} Kip-Proposal\\.pdf$`));
await saveProposal({ proposalId: "p1" });
assert.match(made.at(-1), /^_outreach\/No partner\//);
data = dataBefore;
const savedSoFar = made.length;
assert.equal((await saveProposal({ proposalId: "../x" })).status, 400);
r = await saveProposal({ proposalId: "gone", projectId: kipSite.id });
assert.deepEqual([r.status, r.data.error, made.length], [502, "This proposal does not exist.", savedSoFar]);

// ---- a client's folder is made when the client is saved ----
const homeOf = (c) => path(all.get(c.clientFolderId));
const named = (name) => [...all.values()].filter((x) => x.name.toLowerCase() === name.toLowerCase());
const fig = await client({ name: "Fig", stage: "client" });
const gum = await client({ name: "Gum", stage: "prospect" });
assert.deepEqual([homeOf(fig), homeOf(gum)], ["Fig/", "_prospects/Gum/"]);
assert.ok(tree().includes("Fig/Brand/") && tree().includes("_prospects/Gum/Brand/"));
assert.equal(fig.clientFolderUrl, all.get(fig.clientFolderId).getUrl());
assert.equal((await seen(fig.id)).clientFolderUrl, fig.clientFolderUrl);
// projects use that folder, even after someone renames it in Drive
all.get(gum.clientFolderId).name = "Gum Studio";
const gumSite = await project(gum.id, "Site");
assert.equal(gumSite.clientFolderId, gum.clientFolderId);
assert.equal(where(gumSite), `_prospects/Gum Studio/${month} Site/`);
assert.equal(named("Gum").length, 0);
// signing without a project moves the folder and keeps the link
const hop = await client({ name: "Hop", stage: "prospect" });
r = await call("PATCH", `/clients/${hop.id}`, { stage: "client" });
assert.deepEqual([homeOf(r.data), r.data.clientFolderId], ["Hop/", hop.clientFolderId]);
// a folder that is already there is used, wherever it is and whatever its capitals
const ivy = folder("IVY", root), jay = folder("Jay", root.getFoldersByName("_prospects").next());
assert.equal((await client({ name: "Ivy", stage: "prospect" })).clientFolderId, ivy.getId());
assert.equal((await client({ name: "Jay", stage: "client" })).clientFolderId, jay.getId());
assert.deepEqual([path(ivy), path(jay), named("ivy").length, named("jay").length], ["IVY/", "Jay/", 1, 1]);
// a folder in the trash isn't used, and the client gets the new link
all.get(fig.clientFolderId).trashed = true; all.get(fig.clientFolderId).parent = null;
const figSite = await project(fig.id, "Site");
assert.notEqual(figSite.clientFolderId, fig.clientFolderId);
assert.equal((await seen(fig.id)).clientFolderId, figSite.clientFolderId);
// Drive fails: the client is saved, and the button makes the folder later without doubling it
broken = "createClientFolder";
const koa = await client({ name: "Koa", stage: "client" });
assert.match(koa.folderProblem, /Google is busy/);
assert.equal((await seen(koa.id)).clientFolderUrl, "");
assert.equal((await call("POST", `/clients/${koa.id}/drive`)).status, 502);
broken = "";
r = await call("POST", `/clients/${koa.id}/drive`);
assert.deepEqual([r.status, homeOf(r.data)], [200, "Koa/"]);
r = await call("POST", `/clients/${koa.id}/drive`);
assert.deepEqual([r.data.clientFolderId, named("Koa").length], [(await seen(koa.id)).clientFolderId, 1]);
assert.equal((await call("POST", "/clients/nope/drive")).status, 404);
// an older script: saved with a clear message, and the first project still makes the folder
oldScript = true;
const lim = await client({ name: "Lim", stage: "client" });
assert.match(lim.folderProblem, /new version of your Google Apps Script/);
const limSite = await project(lim.id, "Site");
assert.equal(where(limSite), `Lim/${month} Site/`);
assert.equal((await seen(lim.id)).clientFolderId, limSite.clientFolderId);
oldScript = false;

// importing makes no folder and no task
const done = folder("2024 Old shop", all.get(kipSite.clientFolderId));
const count = all.size;
r = await call("POST", "/projects", { clientId: kip.id, name: "Old shop", imported: true, createDrive: true, driveFolderUrl: done.getUrl(), services: ["Website"] });
assert.equal(r.status, 201, JSON.stringify(r.data));
assert.deepEqual([r.data.status, r.data.tasks.length, r.data.driveFolderId, r.data.services], ["done", 0, done.getId(), ["Website"]]);
assert.equal(all.size, count);
assert.equal((await call("POST", "/projects", { clientId: kip.id, name: "Again", imported: true, driveFolderUrl: done.getUrl() })).status, 409);
assert.equal((await call("POST", "/projects", { clientId: kip.id, name: "Bad", imported: true, driveFolderUrl: "https://drive.google.com/file/d/1234567890ab" })).status, 400);

// a project from before clients gets one, and removing hides it without touching anything else
assert.equal((await call("PATCH", `/projects/${r.data.id}`, { clientId: "nope" })).status, 404);
assert.equal((await call("DELETE", `/projects/${r.data.id}`)).status, 200);
assert.ok(!(await call("GET", "/projects")).data.projects.some((p) => p.id === r.data.id));
assert.ok(JSON.parse(data).projects.some((p) => p.id === r.data.id && p.removed));
assert.ok(all.has(done.getId()));

// entries saved before the four statuses
const raw = JSON.parse(data);
raw.projects.push(...[["a", "prospect", "active"], ["b", "prospect", "done"], ["c", "prospect", "on hold"], ["d", undefined, undefined]].map(([id, kind, status]) => ({ id: `legacy-${id}`, name: id, kind, status, tasks: [] })));
data = JSON.stringify(raw);
list = (await call("GET", "/projects")).data.projects.filter((p) => p.id.startsWith("legacy"));
assert.deepEqual(list.map((p) => p.status), ["prospect", "done", "on hold", "active"]);

// the home page search: by project name, by filter, busy clients first
{
  const c = (id, name) => ({ id, name, stage: "client", website: "", contacts: [] });
  const cs = [c("1", "Alder"), c("2", "Birch")];
  const ps = [{ clientId: "1", name: "SEO", website: "", status: "done" }, { clientId: "2", name: "Shop", website: "", status: "active" }];
  const names = (o) => findClients(cs, ps, o).map((x) => [x.client.name, x.active, x.matches.length]);
  assert.deepEqual(names({}), [["Birch", 1, 0], ["Alder", 0, 0]]);
  assert.deepEqual(names({ q: "seo" }), [["Alder", 0, 1]]);
  assert.deepEqual(names({ q: "birch" }), [["Birch", 1, 0]]);
  assert.deepEqual(names({ fits: (p) => p.status === "done" }), [["Alder", 0, 1]]);
}

assert.equal(locked, false);

console.log("folders: all checks passed");
