// Runs the real Code.gs against a fake Google (Drive, Docs) through the API. No network needed.
// Usage: node test/test-brief.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { handle } from "../lib/core.js";
import { clientLinks } from "../lib/clients.js";
import { changesToBody, prefill, projectChanges } from "../lib/brief.js";

// ---- fake Google ----
const files = new Map(), docs = new Map();
let n = 0, failOn = "";
const newId = (kind) => `${kind}${++n}`;

const iter = (list) => { const l = [...list]; return { hasNext: () => l.length > 0, next: () => l.shift() }; };
function file(id, name, text = "") {
  const f = { id, name, text, trashed: false, parent: null, getId: () => id, isTrashed: () => f.trashed, setTrashed: (v) => { f.trashed = v; }, moveTo: (x) => { f.parent = x; },
    getBlob: () => ({ getDataAsString: () => f.text }), setContent: (t) => { f.text = t; } };
  files.set(id, f); return f;
}
function folder(name) {
  const kids = [];
  const f = { name, kids, getName: () => name, getFolders: () => iter(kids), getId: () => name, getUrl: () => `https://drive.google.com/drive/folders/${name}`, isTrashed: () => false, getFoldersByName: (x) => iter(kids.filter((k) => k.name === x)),
    createFolder: (x) => { const k = folder(x); kids.push(k); return k; } };
  return f;
}
const allFolders = (f) => [f, ...f.kids.flatMap(allFolders)];
const root = folder("root"), team = folder("teamfolder1");

function cell(text) {
  const c = { text: String(text), getText: () => c.text, setText: (t) => { c.text = t; }, setBackgroundColor() {}, editAsText: () => ({ setBold: (v) => { c.bold = v; }, setLinkUrl: (u) => { c.link = u; } }) };
  return c;
}
function row(cells) {
  const r = { cells: cells.map(cell), getNumCells: () => r.cells.length, getCell: (i) => r.cells[i], getText: () => r.cells.map((c) => c.text).join("\n"), appendTableCell: (t) => r.cells.push(cell(t)) };
  return r;
}
function table(rows) {
  const t = { kind: "table", rows: rows.map(row), getType: () => "TABLE", getNumRows: () => t.rows.length, getRow: (i) => t.rows[i], getCell: (i, j) => t.rows[i].cells[j],
    insertTableRow: (i) => { const r = row([]); t.rows.splice(i, 0, r); return r; } };
  return t;
}
function para(text, kind = "p") {
  const p = { kind, text, getType: () => (kind === "li" ? "LIST_ITEM" : "PARAGRAPH"), asParagraph: () => p, getText: () => text, setHeading: (h) => { p.heading = h; return p; }, setGlyphType: () => p,
    editAsText: () => ({ setBold: (a, b) => { assert.ok(b < text.length); p.bold = b + 1; } }) };
  return p;
}
function body() {
  const kids = [para("")];
  const add = (x) => { kids.push(x); return x; };
  return { kids, appendParagraph: (t) => add(para(t)), appendListItem: (t) => add(para(t, "li")), appendTable: (r) => { r.forEach((x) => x.forEach((c) => assert.equal(typeof c, "string"))); return add(table(r)); },
    getTables: () => kids.filter((k) => k.kind === "table"), getChild: (i) => kids[i], getNumChildren: () => kids.length, removeChild: (x) => kids.splice(kids.indexOf(x), 1),
    getText: () => kids.map((k) => (k.kind === "table" ? k.rows.map((r) => r.getText()).join("\n") : k.text)).join("\n") };
}
const tab = (title) => ({ tabProperties: { tabId: newId("t."), title }, childTabs: [], body: body() });
const walk = (tabs) => tabs.flatMap((t) => [t, ...walk(t.childTabs)]);
const openDoc = (id) => {
  const tabs = docs.get(id);
  const wrap = (t) => ({ getId: () => t.tabProperties.tabId, asDocumentTab: () => ({ getBody: () => t.body }) });
  return { getId: () => id, getTabs: () => tabs.map(wrap), getTab: (x) => wrap(walk(tabs).find((t) => t.tabProperties.tabId === x)), saveAndClose() { if (failOn === "fill" && walk(tabs).length > 1) throw new Error("Google is busy"); } };
};
// A tab's text the way the Docs API gives it. `target` lets a style request find what it styles.
const targets = new Map();
let at = 1;
function run(text, bold, target) { const startIndex = at; at += Math.max(text.length, 1); targets.set(startIndex, target); return { startIndex, endIndex: at, textRun: { content: text, textStyle: bold ? { bold } : {} } }; }
function content(b) {
  return b.kids.map((k) => {
    if (k.kind === "table") return { table: { tableRows: k.rows.map((r) => ({ tableCells: r.cells.map((c) => ({ content: [{ paragraph: { paragraphStyle: { namedStyleType: "NORMAL_TEXT" }, elements: [run(c.text, c.bold, c)] } }] })) })) } };
    const elements = k.bold ? [run(k.text.slice(0, k.bold), true, k), run(k.text.slice(k.bold), false, k)] : [run(k.text, false, k)];
    return { startIndex: elements[0].startIndex, endIndex: at, paragraph: { paragraphStyle: { namedStyleType: { h1: "HEADING_1", h2: "HEADING_2" }[k.heading] || "NORMAL_TEXT" }, elements } };
  });
}
const Docs = { Documents: {
  get: (id) => { const read = (t) => ({ ...t, documentTab: { body: { content: content(t.body) } }, childTabs: t.childTabs.map(read) }); return { tabs: docs.get(id).map(read) }; },
  batchUpdate: ({ requests }, id) => ({ replies: requests.map((q) => {
    const tabs = docs.get(id);
    if (q.addDocumentTab) {
      const { title, index, parentTabId } = q.addDocumentTab.tabProperties;
      assert.ok(title.length <= 50);
      const list = parentTabId ? walk(tabs).find((t) => t.tabProperties.tabId === parentTabId).childTabs : tabs;
      assert.ok(index <= list.length, "tab index out of range");
      const t = tab(title); list.splice(index, 0, t);
      return { addDocumentTab: { tabProperties: t.tabProperties } };
    }
    if (q.updateNamedStyle) { const { tabId, namedStyle: s } = q.updateNamedStyle; const t = walk(tabs).find((x) => x.tabProperties.tabId === tabId); (t.styles ||= {})[s.namedStyleType] = s.textStyle; return {}; }
    if (q.updateParagraphStyle) { targets.get(q.updateParagraphStyle.range.startIndex).line = true; return {}; }
    if (q.updateTextStyle) { const { range, textStyle } = q.updateTextStyle; const { red } = textStyle.foregroundColor.color.rgbColor; assert.ok(red > 0 && red < 0.01, "Google drops pure black from single words"); targets.get(range.startIndex).weight = textStyle.weightedFontFamily.weight; return {}; }
    if (q.updateDocumentTabProperties) { const { tabId, title } = q.updateDocumentTabProperties.tabProperties; walk(tabs).find((t) => t.tabProperties.tabId === tabId).tabProperties.title = title; return {}; }
    for (const list of [tabs, ...walk(tabs).map((t) => t.childTabs)]) {
      const i = list.findIndex((t) => t.tabProperties.tabId === q.deleteTab.tabId);
      if (i >= 0) list.splice(i, 1);
    }
    return {};
  }) }),
} };
const props = {};
const google = {
  console: { log() {} },
  DriveApp: {
    getRootFolder: () => root, getFolderById: (id) => { const f = allFolders(team).find((x) => x.name === id); if (!f) throw new Error("no folder"); return f; },
    getFileById: (id) => { if (!files.has(id)) throw new Error("no file"); return files.get(id); },
    getFilesByName: () => iter([]), createFile: (name, text) => file(newId("f"), name, text),
  },
  DocumentApp: {
    create: (name) => { const id = newId("doc"); file(id, name); docs.set(id, [tab("Tab 1")]); return openDoc(id); }, openById: openDoc,
    ParagraphHeading: { HEADING1: "h1", HEADING2: "h2", NORMAL: "p" }, GlyphType: { BULLET: "b" }, ElementType: { PARAGRAPH: "PARAGRAPH" },
  },
  Docs,
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k], setProperty: (k, v) => { props[k] = v; } }) },
  ContentService: { MimeType: { JSON: "json" }, createTextOutput: (text) => ({ setMimeType: () => text }) },
};
const source = readFileSync(new URL("../../../packages/drive/apps-script/Code.gs", import.meta.url), "utf8").replace("PASTE_A_LONG_RANDOM_SECRET_HERE", "s3cret");
vm.createContext(google);
vm.runInContext(source, google);

let oldScript = false, version6 = false, failAction = "";
globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  if (u.hostname === "script.google.com") {
    const b = JSON.parse(opts.body);
    if (b.action === failAction) return new Response('{"ok":false,"error":"Google is busy"}');
    if (version6 && b.action === "addBriefMonth") throw new Error("an old script must not be asked");
    if (version6 && b.action === "getData") return new Response(JSON.stringify({ ...JSON.parse(google.doPost({ postData: { contents: opts.body } })), version: 6 }));
    return new Response(oldScript && /brief/i.test(b.action) ? '{"ok":false,"error":"Unknown action"}' : google.doPost({ postData: { contents: opts.body } }));
  }
  return new Response(JSON.stringify(u.pathname.endsWith("/cards") || u.pathname.endsWith("/lists") ? [] : { id: "b", name: "Board", url: "https://trello.com/b/x" }));
};
const env = { TRELLO_KEY: "k", TRELLO_TOKEN: "t", TRELLO_BOARD_ID: "x", DRIVE_SCRIPT_URL: "https://script.google.com/macros/s/x/exec", DRIVE_SECRET: "s3cret" };
const call = async (method, path, b) => {
  const res = await handle(new Request(`http://localhost/api${path}`, { method, headers: { "content-type": "application/json" }, body: b && JSON.stringify(b) }), env);
  return { status: res.status, data: await res.json() };
};
const script = (b) => JSON.parse(google.doPost({ postData: { contents: JSON.stringify({ secret: "s3cret", ...b }) } }));
const add = (id, extra = {}) => assert.ok(script({ action: "createProject", project: { id, name: `Project ${id}`, status: "active", categories: [{ name: "General", owner: "Ana" }, { name: "Website", owner: "Ben" }, { name: "Design", owner: "" }], tasks: [], links: [], team: [], ...extra } }).ok);
const titles = (tabs) => tabs.map((t) => t.tabProperties.title);
const find = (id, title) => walk(docs.get(id)).find((t) => t.tabProperties.title === title);
const cellOf = (t, label) => t.body.getTables().flatMap((x) => x.rows).find((r) => r.cells[0].text === label)?.cells[1];

// the setup check in the script editor passes and cleans up
google.checkBriefSetup();
assert.ok([...files.values()].every((f) => !f.name.startsWith("Brief setup") || f.trashed));

script({ action: "saveSettings", settings: { driveParent: "https://drive.google.com/drive/folders/teamfolder1" } });
add("project-01", { client: "Acme Co", website: "https://acme.test", links: [{ label: "Figma", url: "https://figma.test/a" }], scanNotes: [{ date: "2026-12-29", text: "First note" }, { date: "2026-12-30", text: "Previously WordPress, now Webflow" }] });
add("project-02", { client: "Other" });
add("project-03");

// a brief needs a client and good links
assert.equal((await call("POST", "/projects/project-01/brief", { client: " " })).status, 400);
let r = await call("POST", "/projects/project-01/brief", { client: "Acme Co", answers: { figma: "javascript:alert(1)" } });
assert.equal(r.status, 400); assert.match(r.data.error, /Figma file/);
assert.equal(docs.size, 1);

// old script: a clear message
oldScript = true;
r = await call("POST", "/projects/project-01/brief", { client: "Acme Co" });
assert.match(r.data.error, /Code\.gs/);
oldScript = false;

// Docs API not turned on: a clear message, nothing made
const kept = google.Docs; delete google.Docs;
r = await call("POST", "/projects/project-01/brief", { client: "Acme Co" });
assert.match(r.data.error, /Google Docs API is not turned on/); google.Docs = kept;

// a failure half way puts the new doc in the trash
failOn = "fill";
r = await call("POST", "/projects/project-01/brief", { client: "Acme Co" });
assert.match(r.data.error, /busy/); failOn = "";
assert.ok([...files.values()].filter((f) => f.id.startsWith("doc")).every((f) => f.trashed));

// new client: one doc with every tab
const answers = { projectName: "New site", services: ["Website", "SEO"], platform: "Webflow", startDate: "2027-01-05", projectType: "One-time", inScope: "Home\n\nAbout", goal: "Get more calls\n \nLook modern", goals2: "One line from an old draft", figma: "figma.test/a", email: "hi@acme.test", leadName: "Ana" };
r = await call("POST", "/projects/project-01/brief", { client: "  Acme   Co ", answers });
assert.equal(r.status, 201, JSON.stringify(r.data));
const p1 = r.data, doc = p1.briefDocId;
assert.equal(p1.briefClient, "Acme Co");
assert.equal(p1.briefUrl, `https://docs.google.com/document/d/${doc}/edit?tab=${p1.briefTabId}`);
assert.equal(files.get(doc).name, "Acme Co - Client brief");
// saved at the top of the client's own folder, which the failed try above made only once
assert.equal(files.get(doc).parent.name, "Acme Co");
assert.deepEqual(team.kids.map((k) => k.name), ["Acme Co"]);
assert.deepEqual(titles(docs.get(doc)), ["Client", "Logins and access", "Links and assets", "New site"]);
assert.deepEqual(titles(docs.get(doc)[3].childTabs), ["Overview", "Goals", "Team and scope", "Service details", "Notes"]);
assert.equal(cellOf(find(doc, "Client"), "Email").text, "hi@acme.test");
assert.equal(cellOf(find(doc, "Overview"), "Start date").text, "Jan 5, 2027");
assert.equal(cellOf(find(doc, "Overview"), "Figma file").link, "https://figma.test/a");
assert.equal(cellOf(find(doc, "Overview"), "Retainer cycle"), undefined);
assert.equal(cellOf(find(doc, "Team and scope"), "Project lead").text, "Ana");
assert.deepEqual(find(doc, "Team and scope").body.kids.filter((k) => k.kind === "li").slice(0, 2).map((k) => k.text), ["Home", "About"]);
assert.deepEqual(find(doc, "Service details").body.kids.filter((k) => k.heading === "h2").map((k) => k.text), ["Website", "SEO"]);
assert.ok(walk(docs.get(doc)).every((t) => t.body.kids[0].heading === "h1"));

// the look: Inter, semibold black titles with a line under them, regular #666666 text
for (const t of walk(docs.get(doc))) {
  const { NORMAL_TEXT: text, HEADING_1: title, HEADING_2: label } = t.styles;
  assert.deepEqual([text, title, label].map((s) => [s.weightedFontFamily.fontFamily, s.weightedFontFamily.weight, Math.round(s.foregroundColor.color.rgbColor.red * 255)]), [["Inter", 400, 102], ["Inter", 600, 0], ["Inter", 600, 0]]);
  assert.deepEqual(t.body.kids.filter((k) => k.line).map((k) => k.heading), ["h1"]);
  for (const x of t.body.getTables()) x.rows.forEach((w, i) => w.cells.forEach((c, j) => assert.equal(c.weight, c.text && (i === 0 || j === 0) ? 600 : undefined, c.text)));
}

// goals: a title for each, and one bullet per answer
assert.deepEqual(find(doc, "Goals").body.kids.map((k) => [k.heading || k.kind, k.text]), [
  ["h1", "Goals"], ["h2", "Primary goal"], ["li", "Get more calls"], ["li", "Look modern"], ["h2", "Secondary goals"], ["li", "One line from an old draft"],
  ["h2", "How we measure success"], ["li", ""], ["h2", "What the client does not want"], ["li", ""]]);

// the dashboard refuses a second brief, and the script changes nothing if asked again
assert.equal((await call("POST", "/projects/project-01/brief", { client: "Acme Co" })).status, 409);
await call("PATCH", "/projects/project-01", { briefUrl: "" });
r = await call("POST", "/projects/project-01/brief", { client: "Acme Co" });
assert.equal(r.data.briefUrl, p1.briefUrl);
assert.equal(docs.get(doc).length, 4);

// same client in other capitals: a new project tab in the same doc, team text untouched
cellOf(find(doc, "Client"), "Industry").setText("Typed by the team");
r = await call("POST", "/projects/project-02/brief", { client: "ACME co", answers: { projectType: "Monthly retainer", retainerCycle: "Starts on the 1st" } });
assert.equal(r.data.briefDocId, doc); assert.equal(r.data.briefClient, "Acme Co");
assert.deepEqual(titles(docs.get(doc)), ["Client", "Logins and access", "Links and assets", "New site", "Project project-02"]);
assert.equal(cellOf(find(doc, "Client"), "Industry").text, "Typed by the team");
assert.equal(cellOf(docs.get(doc)[4].childTabs[0], "Retainer cycle").text, "Starts on the 1st");

// a failure for an existing client takes back only the new tab
failOn = "fill";
assert.notEqual((await call("POST", "/projects/project-03/brief", { client: "Acme Co" })).status, 201);
failOn = "";
assert.equal(docs.get(doc).length, 5); assert.equal(files.get(doc).trashed, false);

// Google's 100 tab limit
const extra = Array.from({ length: 82 }, () => tab("x")); docs.get(doc).push(...extra);
r = await call("POST", "/projects/project-03/brief", { client: "Acme Co" });
assert.match(r.data.error, /100 tabs/);
docs.get(doc).splice(5);

// notes: newest first, only once, and only notes the project has
const notes = () => Array.from(find(doc, "Notes").body.getTables()[0].rows, (x) => Array.from(x.cells, (c) => c.text));
r = await call("POST", "/projects/project-01/brief/notes", { date: "2026-12-29", text: "First note" });
assert.equal(r.status, 200); assert.deepEqual(r.data.scanNotes.map((x) => Boolean(x.inBrief)), [true, false]);
for (let i = 0; i < 2; i++) await call("POST", "/projects/project-01/brief/notes", { date: "2026-12-30", text: "Previously WordPress, now Webflow" });
assert.deepEqual([...notes()], [["Date", "Note or decision", "Added by"], ["Dec 30, 2026", "Previously WordPress, now Webflow", "Dashboard"], ["Dec 29, 2026", "First note", "Dashboard"]]);
assert.equal((await call("POST", "/projects/project-01/brief/notes", { date: "2026-12-30", text: "Made up" })).status, 404);
assert.equal((await call("POST", "/projects/project-03/brief/notes", { date: "2026-12-30", text: "x" })).status, 404);

// doc in the trash: a note is refused, and a new brief makes a new doc
files.get(doc).trashed = true;
await call("PATCH", "/projects/project-02", { briefUrl: "" });
r = await call("POST", "/projects/project-02/brief", { client: "Acme Co" });
assert.notEqual(r.data.briefDocId, doc);

// an unsigned client goes in _prospects, and a client is found in either place
add("project-04", { kind: "prospect" }); add("project-05");
r = await call("POST", "/projects/project-04/brief", { client: "Maybe Ltd" });
assert.equal(files.get(r.data.briefDocId).parent.name, "Maybe Ltd");
assert.deepEqual(team.kids.map((k) => k.name), ["Acme Co", "_prospects"]);
files.get(r.data.briefDocId).trashed = true;
r = await call("POST", "/projects/project-05/brief", { client: "maybe  ltd" });
assert.equal(files.get(r.data.briefDocId).parent, team.kids[1].kids[0]); assert.equal(team.kids[1].kids.length, 1);

// a renamed client keeps one doc: it is found by the name it was made with
{
  const c = (await call("POST", "/clients", { name: "Rowan", contacts: [{ name: "Kai", role: "Owner", email: "kai@rowan.test" }] })).data;
  add("project-06", { clientId: c.id }); add("project-07", { clientId: c.id, retainer: true, startDate: "2027-01-05" });
  const one = await call("POST", "/projects/project-06/brief", {});
  assert.equal(one.status, 201, JSON.stringify(one.data));
  await call("PATCH", `/clients/${c.id}`, { name: "Rowan Group" });
  const two = await call("POST", "/projects/project-07/brief", {});
  assert.equal(two.data.briefDocId, one.data.briefDocId);
  const d = (await call("GET", "/dashboard")).data;
  const a = prefill(d.projects.find((x) => x.id === "project-07"), "x", d.clients[0]);
  assert.deepEqual([a.client, a.contact, a.email, a.projectType, a.startDate], ["Rowan Group", "Kai, Owner", "kai@rowan.test", "Monthly retainer", "2027-01-05"]);
  assert.deepEqual(projectChanges(two.data, { ...a, projectType: "Monthly retainer", dueDate: "2027-02-01" }).map((x) => [x.key, x.body]), [["dueDate", { dueDate: "2027-02-01" }]]);
}

// a brief made on the client's page has only the client's tabs, and projects add theirs to it
{
  const c = (await call("POST", "/clients", { name: "Hazel", stage: "prospect", website: "hazel.test" })).data;
  const make = (id, answers) => call("POST", `/clients/${id}/brief`, { answers });
  const seen = async (id) => { const d = (await call("GET", "/dashboard")).data; return clientLinks(d.clients.find((x) => x.id === id), d.projects).briefUrl; };
  assert.equal((await make("nope")).status, 404);
  assert.equal((await make(c.id, { website: "javascript:alert(1)" })).status, 400);
  const one = await make(c.id, { industry: "Food", website: "hazel.test" });
  assert.equal(one.status, 201, JSON.stringify(one.data));
  const d = one.data.client.briefDocId;
  assert.equal(files.get(d).name, "Hazel - Client brief");
  assert.equal(files.get(d).parent, team.kids.find((k) => k.name === "_prospects").kids.find((k) => k.name === "Hazel"));
  assert.deepEqual(titles(docs.get(d)), ["Client", "Logins and access", "Links and assets"]);
  assert.ok(docs.get(d).every((t) => !t.childTabs.length));
  assert.equal(cellOf(find(d, "Client"), "Industry").text, "Food");
  assert.equal(cellOf(find(d, "Links and assets"), "Live website").link, "https://hazel.test");
  assert.equal(await seen(c.id), `https://docs.google.com/document/d/${d}/edit`);
  // asking again changes nothing, and a rename keeps the same doc
  assert.equal((await make(c.id)).data.client.briefDocId, d);
  await call("PATCH", `/clients/${c.id}`, { name: "Hazel Group" });
  add("project-08", { clientId: c.id });
  assert.equal((await call("POST", "/projects/project-08/brief", {})).data.briefDocId, d);
  assert.deepEqual(titles(docs.get(d)), ["Client", "Logins and access", "Links and assets", "Project project-08"]);
  // the doc was put in the trash: the next project makes a new one and the client links to it
  files.get(d).trashed = true;
  add("project-09", { clientId: c.id });
  const next = (await call("POST", "/projects/project-09/brief", {})).data.briefDocId;
  assert.notEqual(next, d); assert.ok((await seen(c.id)).includes(next));

  // removed and added again: the old doc is linked, not copied or changed
  const elm = (await call("POST", "/clients", { name: "Elm" })).data;
  const doc1 = (await make(elm.id)).data.client.briefDocId;
  await call("DELETE", `/clients/${elm.id}`);
  const again = (await call("POST", "/clients", { name: "elm" })).data;
  const linked = (await make(again.id)).data;
  assert.deepEqual([linked.client.briefDocId, linked.found], [doc1, true]);
  assert.equal(docs.get(doc1).length, 3);
  // ... and if that doc is in the trash they get a new one
  await call("DELETE", `/clients/${again.id}`);
  files.get(doc1).trashed = true;
  const third = (await call("POST", "/clients", { name: "Elm" })).data;
  failOn = "fill";
  assert.notEqual((await make(third.id)).status, 201); failOn = "";
  assert.equal(await seen(third.id), "", "a failed try doesn't link to the trashed doc");
  const fresh = (await make(third.id)).data;
  assert.notEqual(fresh.client.briefDocId, doc1); assert.equal(fresh.found, false);
}

// monthly retainers: tasks, a folder and a brief tab, each only once
{
  const setLists = (seo) => script({ action: "saveSettings", settings: { driveParent: "https://drive.google.com/drive/folders/teamfolder1", lists: [{ name: "General", tasks: ["Kickoff"] }, { name: "SEO", tasks: seo }, { name: "Care", tasks: ["Backups"] }] } });
  setLists(["Rank check", "Report"]);
  team.createFolder("retainerfolder");
  const id = "project-10";
  add(id, { client: "Fern", retainer: true, driveFolderId: "retainerfolder", driveFolderUrl: "https://drive.google.com/drive/folders/retainerfolder" });
  const addMonth = (month) => call("POST", `/projects/${id}/months`, { month });
  const own = (r) => r.data.project.tasks.filter((t) => t.month).map((t) => `${t.month} ${t.category} ${t.name}`);
  const folders = () => team.kids.find((k) => k.name === "retainerfolder").kids.map((k) => k.name);
  assert.equal((await addMonth("2027-13")).status, 400);
  assert.match((await addMonth("2027-01")).data.error, /No repeating lists/);
  await call("PATCH", `/projects/${id}`, { monthly: [{ name: "SEO", owner: "Ana" }, { name: "Care" }] });

  // no brief yet: tasks and folder, and nothing to complain about
  let m = await addMonth("2027-01");
  assert.equal(m.status, 201, JSON.stringify(m.data)); assert.deepEqual(m.data.problems, []);
  assert.deepEqual(own(m), ["2027-01 SEO Rank check", "2027-01 SEO Report", "2027-01 Care Backups"]);
  assert.deepEqual(folders(), ["2027-01 January"]);
  assert.deepEqual(m.data.project.months[0].lists.map((l) => [l.name, l.owner, l.total]), [["SEO", "Ana", 2], ["Care", "", 1]]);
  assert.ok(m.data.project.categories.every((c) => c.total === 0), "the project's own lists stay as they were");

  // the brief comes later: the same call adds only the tab, and again changes nothing
  const fern = (await call("POST", `/projects/${id}/brief`, { client: "Fern" })).data;
  const parent = () => docs.get(fern.briefDocId).find((t) => t.tabProperties.tabId === fern.briefTabId).childTabs;
  version6 = true;
  m = await addMonth("2027-01"); assert.match(m.data.problems[0], /new version of your Google Apps Script/); assert.equal(m.status, 200);
  version6 = false;
  failOn = "fill";
  m = await addMonth("2027-01"); assert.match(m.data.problems[0], /busy/); failOn = "";
  for (let i = 0; i < 2; i++) { m = await addMonth("2027-01"); assert.deepEqual(m.data.problems, []); }
  assert.deepEqual(titles(parent()), ["Overview", "Goals", "Team and scope", "Service details", "Notes", "January 2027"]);
  assert.equal(m.data.project.months[0].tabUrl, `https://docs.google.com/document/d/${fern.briefDocId}/edit?tab=${parent().at(-1).tabProperties.tabId}`);
  assert.deepEqual(parent().at(-1).body.kids.filter((k) => k.heading).map((k) => k.text), ["January 2027", "This month's deliverables", "Work done", "Results or report link", "Waiting on", "Notes for the month"]);
  assert.equal(own(m).length, 3); assert.deepEqual(folders(), ["2027-01 January"]);

  // a list edited in Settings changes the next month only, and a tab the team made is used as it is
  setLists(["Rank check", "Report", "Backlinks"]);
  await call("POST", "/checklists/add-to-projects", { added: [{ list: "SEO", type: "", steps: ["Backlinks"] }] });
  const theirs = tab("February 2027"); theirs.body.appendParagraph("Ours"); parent().push(theirs);
  m = await addMonth("2027-02");
  assert.equal(own(m).filter((t) => t.startsWith("2027-01")).length, 3); assert.equal(own(m).filter((t) => t.startsWith("2027-02")).length, 4);
  assert.equal(parent().length, 7); assert.equal(theirs.body.getText(), "\nOurs");
  assert.ok(m.data.project.months[0].tabUrl.endsWith(theirs.tabProperties.tabId));

  // two people add March at the same moment: one set of tasks
  await Promise.all([addMonth("2027-03"), addMonth("2027-03")]);
  m = await addMonth("2027-03"); assert.equal(own(m).filter((t) => t.startsWith("2027-03")).length, 4); assert.equal(parent().length, 8);
  // saving the month failed after its tasks were added: trying again doesn't double them
  failAction = "updateProject"; assert.notEqual((await addMonth("2027-04")).status, 201); failAction = "";
  m = await addMonth("2027-04"); assert.equal(own(m).filter((t) => t.startsWith("2027-04")).length, 4);

  // a task typed into a month stays there; removing the month leaves the others, and it can be added again
  await call("POST", `/projects/${id}/tasks`, { category: "SEO", name: "Extra", month: "2027-03" });
  assert.equal((await call("POST", `/projects/${id}/tasks`, { category: "SEO", name: "Extra", month: "2027-09" })).status, 404);
  m = await call("DELETE", `/projects/${id}/months/2027-03`);
  assert.deepEqual(m.data.project.months.map((x) => x.month), ["2027-04", "2027-02", "2027-01"]); assert.equal(own(m).filter((t) => t.startsWith("2027-03")).length, 0);
  m = await addMonth("2027-03"); assert.equal(own(m).filter((t) => t.startsWith("2027-03")).length, 4); assert.equal(parent().length, 9);
  assert.equal(folders().length, 4);
  // ticking works on month tasks, and a removed list from the project leaves the months alone
  const t = m.data.project.tasks.find((x) => x.month === "2027-03");
  m = { data: { project: (await call("PATCH", `/projects/${id}/tasks/${t.id}`, { done: true })).data } };
  assert.equal(m.data.project.months.find((x) => x.month === "2027-03").done, 1);
}

// form rules: what is filled in, and what the "update the project too?" notice offers
const p = (await call("GET", "/dashboard")).data.projects.find((x) => x.id === "project-01");
const a = prefill(p, "https://overseer.test/dashboard/projects/project-01");
assert.deepEqual([a.client, a.website, a.figma, a.leadName, a.webName, a.designName], ["Acme Co", "https://acme.test", "https://figma.test/a", "Ana", "Ben", undefined]);
assert.deepEqual(projectChanges(p, { ...a, services: p.services }), []);
const changes = projectChanges(p, { ...a, leadName: "Cy", figma: "https://figma.test/b", proposal: "https://p.test", website: "" });
assert.deepEqual(changes.map((c) => c.key), ["leadName", "figma", "proposal"]);
const update = changesToBody(p, changes);
assert.deepEqual(update, { owners: { General: "Cy" }, links: [{ ...p.links[0], url: "https://figma.test/b" }, { label: "Proposal file", url: "https://p.test" }] });
r = await call("PATCH", "/projects/project-01", update);
assert.equal(r.data.client, "Acme Co"); assert.equal(r.data.categories.find((c) => c.name === "General").owner, "Cy");

console.log("brief: all checks passed");
