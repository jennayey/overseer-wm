// Runs the real Code.gs against a fake Google Drive, through the API. No network needed.
// Usage: node test/test-folders.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { handle } from "../lib/core.js";

// ---- fake Google Drive ----
const all = new Map(), files = new Map(), props = {};
let n = 0, locked = false;
const iter = (list) => { const l = [...list]; return { hasNext: () => l.length > 0, next: () => l.shift() }; };
function folder(name, parent = null) {
  const id = `folder-${String(++n).padStart(6, "0")}`;
  const kids = () => [...all.values()].filter((x) => x.parent === f);
  const f = {
    name, parent, getId: () => id, getName: () => f.name, getUrl: () => `https://drive.google.com/drive/folders/${id}`,
    getParents: () => iter(f.parent ? [f.parent] : []), getFolders: () => iter(kids()), getFoldersByName: (x) => iter(kids().filter((k) => k.name === x)),
    createFolder: (x) => { assert.ok(locked, "folders are only made while holding the lock"); return folder(x, f); },
    moveTo: (x) => { f.parent = x; },
    createFile: (blob) => { files.set(path(f) + blob.name, blob); return { getUrl: () => "https://drive.google.com/file/d/1" }; },
  };
  all.set(id, f);
  return f;
}
const path = (f) => (f.parent ? path(f.parent) + f.name + "/" : "");
const tree = () => [...all.values()].map(path).filter(Boolean).sort();
const root = folder("root");
let data = "{}";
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
  if (u.hostname === "script.google.com") return new Response(google.doPost({ postData: { contents: opts.body } }));
  return new Response(JSON.stringify(/(cards|lists)$/.test(u.pathname) ? [] : { id: "b", name: "Board", url: "https://trello.com/b/x" }));
};
const env = { TRELLO_KEY: "k", TRELLO_TOKEN: "t", TRELLO_BOARD_ID: "x", DRIVE_SCRIPT_URL: "https://script.google.com/macros/s/x/exec", DRIVE_SECRET: "s3cret" };
const call = async (method, url, body) => {
  const res = await handle(new Request(`http://localhost/api${url}`, { method, headers: { "content-type": "application/json" }, body: body && JSON.stringify(body) }), env);
  return { status: res.status, data: await res.json() };
};
const add = async (name, client, kind) => {
  const r = await call("POST", "/projects", { name, client, kind, createDrive: true });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data;
};
const where = (p) => path(all.get(p.driveFolderId));
const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).format(new Date());

// a prospect: the whole layout, inside _prospects
const pitch = await add("New site", "Maple  Dental", "prospect");
const base = `_prospects/Maple Dental/`, home = `${base}${month} New site/`;
assert.deepEqual(tree(), [
  "_archive/", "_prospects/", "_team/", base, `${base}Brand/`, home,
  `${home}00 Documentation/`, `${home}00 Documentation/Proposals/`, `${home}00 Documentation/SOW/`, `${home}01 Client files/`,
  `${home}02 Research and audits/`, `${home}03 Design and assets/`, `${home}04 Build/`, `${home}05 QA/`, `${home}06 Handoff/`,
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
let r = await call("PATCH", `/projects/${pitch.id}`, { kind: "project" });
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.deepEqual([r.data.driveFolderUrl, r.data.clientFolderId], [pitch.driveFolderUrl, pitch.clientFolderId]);
assert.equal(where(pitch), `Maple Dental/${month} New site/`);
assert.equal(where(seo), `Maple Dental/${month} SEO/`);
// the client's other prospect: nothing left to move
r = await call("PATCH", `/projects/${seo.id}`, { kind: "project" });
assert.equal(r.status, 200);
assert.equal(where(seo), `Maple Dental/${month} SEO/`);

// a new pitch for a signed client stays with the client
assert.equal(where(await add("Ads", "Maple Dental", "prospect")), `Maple Dental/${month} Ads/`);

// a signed project for a client still in _prospects moves them out
const oak = await add("Oak pitch", "Oak", "prospect");
await add("Oak site", "Oak", "project");
assert.equal(where(oak), `Oak/${month} Oak pitch/`);

// two folders for one client: nothing moves, the tag stays, and the message says what to do
const elm = await add("Elm pitch", "Elm", "prospect");
const twin = folder("ELM", root);
r = await call("PATCH", `/projects/${elm.id}`, { kind: "project" });
assert.equal(r.status, 502);
assert.match(r.data.error, /Merge them in Drive/);
assert.match(where(elm), /^_prospects\//);
all.delete(twin.getId());
assert.equal((await call("PATCH", `/projects/${elm.id}`, { kind: "project" })).status, 200);
assert.match(where(elm), /^Elm\//);

// a folder someone archived by hand stays there
const ash = await add("Ash pitch", "Ash", "prospect");
all.get(ash.clientFolderId).moveTo(root.getFoldersByName("_archive").next());
assert.equal((await call("PATCH", `/projects/${ash.id}`, { kind: "project" })).status, 200);
assert.match(where(ash), /^_archive\/Ash\//);

// an entry with an old folder: it isn't touched, and scans still save
const old = folder("Old project", root); folder("01 Brief", old);
r = await call("POST", "/projects", { name: "Old project", kind: "prospect" });
await call("PATCH", `/projects/${r.data.id}`, { driveFolderUrl: old.getUrl() });
assert.equal((await handle(new Request(`http://localhost/api/projects/${r.data.id}/scan-files?tool=seekr&folder=run&name=r.csv`, { method: "POST", body: "a" }), env)).status, 201);
assert.ok(files.has("Old project/05 QA/run/r.csv"));
assert.equal((await call("PATCH", `/projects/${r.data.id}`, { kind: "project" })).status, 200);
assert.equal(path(old), "Old project/");

// a slash in a project name doesn't make an extra folder
assert.equal(all.get((await add("Web/SEO", "Fir", "project")).driveFolderId).name, `${month} Web/SEO`);
assert.equal(locked, false);

console.log("folders: all checks passed");
