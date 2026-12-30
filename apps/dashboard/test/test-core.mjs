// Runs the API against a fake in-memory Trello and a fake Apps Script. No network needed.
// Usage: node test/test-core.mjs
import assert from "node:assert/strict";
import { handle } from "../lib/core.js";
import { draftChanges, fromDraft, newList, newRow, toDraft } from "@overseer/dashboard-kit/checklists.js";
import { PROJECT_FOLDERS } from "@overseer/dashboard-kit/drive-folders.js";
import { SERVICES, servicesLabel } from "../lib/entry.js";

let n = 0;
const id = () => (++n).toString(16).padStart(24, "0");
const board = {
  id: "b0a4d0000000000000000001", name: "Team Board", url: "https://trello.com/b/NbSI1IHO/team",
  lists: [{ id: "list-info", name: "Info Board" }, { id: "list-backlog", name: "Backlog" }, { id: "list-doing", name: "Doing" }],
  cards: [],
};
const calls = [];
const driveCalls = [];
let driveData = {};
let scriptVersion = 3;
let trelloDown = false;
let signFails = false;

// ---- fake Apps Script, same behavior as apps-script/Code.gs ----
function appsScript(b) {
  if (b.secret !== "s3cret") return { ok: false, error: "Not allowed" };
  const data = driveData;
  data.projects = data.projects || [];
  const find = (pid) => { const p = data.projects.find((x) => x.id === pid); if (!p) throw new Error("Project not found"); return p; };
  const change = (fn) => { try { const r = fn(); return { ok: true, project: r ? JSON.parse(JSON.stringify(r)) : null }; } catch (e) { return { ok: false, error: e.message }; } };
  switch (b.action) {
    case "createFolder": return { ok: true, id: "drive1", url: "https://drive.google.com/drive/folders/drive1" };
    case "createProjectFolder": return scriptVersion < 5 ? { ok: false, error: "Unknown action" } : { ok: true, id: "drive1", url: "https://drive.google.com/drive/folders/drive1", clientId: "client1", clientUrl: "https://drive.google.com/drive/folders/client1" };
    case "signClient": return scriptVersion < 5 ? { ok: false, error: "Unknown action" } : signFails ? { ok: false, error: "There are two folders" } : { ok: true, moved: true };
    case "saveFile": return scriptVersion < 4 ? { ok: false, error: "Unknown action" } : { ok: true, fileUrl: "https://drive.google.com/file/d/f1", folderUrl: "https://drive.google.com/drive/folders/scan1" };
    case "getData": return { ok: true, version: scriptVersion, data: JSON.parse(JSON.stringify(data)) };
    case "saveSettings": return change(() => { data.settings = b.settings; });
    case "createProject": return change(() => { data.projects.push(b.project); });
    case "updateProject": return change(() => { const p = find(b.id); for (const k of Object.keys(b.fields)) if (k !== "id" && k !== "tasks") p[k] = b.fields[k]; return p; });
    case "addTasks": return change(() => { const p = find(b.id); p.tasks = (p.tasks || []).concat(b.tasks); return p; });
    case "updateTasks": return change(() => { const p = find(b.id); for (const u of b.updates) { const t = p.tasks.find((x) => x.id === u.taskId); if (t) Object.assign(t, u.fields); } return p; });
    case "deleteTask": return change(() => { const p = find(b.id); p.tasks = p.tasks.filter((x) => x.id !== b.taskId); return p; });
    default: return { ok: false, error: "Unknown action" };
  }
}

globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  const m = (opts.method || "GET").toUpperCase();
  calls.push(`${m} ${u.pathname}`);
  const p = Object.fromEntries(u.searchParams);
  const ok = (d) => new Response(JSON.stringify(d), { status: 200 });
  if (u.hostname === "script.google.com") {
    const b = JSON.parse(opts.body);
    driveCalls.push(b);
    return ok(appsScript(b));
  }
  assert.equal(p.key, "k"); assert.equal(p.token, "t");
  let r;
  if (m === "GET" && u.pathname === "/1/boards/NbSI1IHO") return ok({ id: board.id, name: board.name, url: board.url });
  if (m === "GET" && u.pathname === "/1/boards/NbSI1IHO/lists") return ok(board.lists);
  if (m === "GET" && u.pathname === "/1/boards/NbSI1IHO/cards") return ok(board.cards.filter((c) => !c.closed));
  if (m === "POST" && u.pathname === "/1/lists") throw new Error("The dashboard must never create Trello lists");
  if (m === "POST" && u.pathname === "/1/cards") {
    const c = { id: id(), idList: p.idList, name: p.name, desc: p.desc, dueComplete: p.dueComplete === "true", shortUrl: `https://trello.com/c/${n}`, closed: false };
    board.cards.push(c); return ok(c);
  }
  if ((r = u.pathname.match(/^\/1\/cards\/(\w+)$/)) && m === "PUT") {
    const c = board.cards.find((x) => x.id === r[1]);
    if (p.dueComplete !== undefined) c.dueComplete = p.dueComplete === "true";
    return ok(c);
  }
  if ((r = u.pathname.match(/^\/1\/cards\/(\w+)$/)) && m === "DELETE") {
    if (trelloDown) return new Response("server error", { status: 500 });
    const i = board.cards.findIndex((x) => x.id === r[1]);
    if (i < 0) return new Response("The requested resource was not found.", { status: 404 });
    board.cards.splice(i, 1); return ok({ limits: {} });
  }
  return new Response(`unhandled ${m} ${u.pathname}`, { status: 500 });
};

const env = { TRELLO_KEY: "k", TRELLO_TOKEN: "t", TRELLO_BOARD_ID: "NbSI1IHO", DRIVE_SCRIPT_URL: "https://script.google.com/macros/s/x/exec", DRIVE_SECRET: "s3cret" };
// Sign in is checked by the shared Overseer proxy before requests reach the core.
const call = async (method, path, body) => {
  const res = await handle(new Request(`http://localhost${path}`, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, data: await res.json() };
};

// routes also match under the /dashboard base path
assert.equal((await call("GET", "/dashboard/api/nope")).status, 404);
assert.equal((await call("GET", "/elsewhere")).status, 404);

// old Apps Script is caught with a clear message
scriptVersion = 1;
let r = await call("GET", "/api/dashboard");
assert.equal(r.status, 502);
assert.match(r.data.error, /out of date/);
scriptVersion = 3;

// first load: defaults
r = await call("GET", "/api/dashboard");
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.equal(r.data.settings.team.length, 5);
assert.deepEqual(r.data.settings.lists.map((l) => l.name), ["General", "Website", "Design", "SEO", "GHL"]);
assert.equal(r.data.board.list, "Backlog");

// Design list has three types with the approved steps
{
  const design = r.data.settings.lists.find((l) => l.name === "Design");
  assert.deepEqual(design.types.map((t) => [t.name, t.tasks.length]), [["Website", 14], ["Web app", 11], ["Mobile app", 13]]);
  assert.equal(design.tasks.length, 14);
  assert.ok(!JSON.stringify(design).includes("[DRAFT]"));
}
// a saved, untouched [DRAFT] Design list is upgraded in the library on load
driveData.settings = { team: ["Jenna"], subfolders: [], lists: [{ name: "General", tasks: ["Kickoff"] }, { name: "Design", tasks: ["[DRAFT] Moodboard", "[DRAFT] Wireframes"] }] };
r = await call("GET", "/api/dashboard");
assert.equal(r.data.settings.lists.find((l) => l.name === "Design").types.length, 3);
// an edited Design list is left alone
driveData.settings.lists[1].tasks = ["Our own step", "[DRAFT] Wireframes"];
r = await call("GET", "/api/dashboard");
assert.deepEqual(r.data.settings.lists.find((l) => l.name === "Design").tasks, ["Our own step", "[DRAFT] Wireframes"]);
delete driveData.settings;
r = await call("GET", "/api/dashboard");

// settings
r = await call("PUT", "/api/settings", {
  team: "Jenna\nAna\nBen\nCy\nDee",
  lists: [{ name: "Website", tasks: "Build\nLaunch" }, { name: "general", tasks: "Kickoff\nHandover" }, { name: "SEO", tasks: "Audit\nKeywords" }, { name: "GHL", tasks: "Pipeline" }],
});
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.deepEqual(r.data.settings.lists.map((l) => l.name), ["General", "Website", "SEO", "GHL"]);
assert.equal((await call("PUT", "/api/settings", { driveParent: "not a link!" })).status, 400);
r = await call("PUT", "/api/settings", {
  team: "Jenna\nAna\nBen\nCy\nDee", driveParent: "https://drive.google.com/drive/u/0/folders/0AbCdEfGhIjKlUk9PVA",
  lists: [{ name: "Website", tasks: "Build\nLaunch" }, { name: "general", tasks: "Kickoff\nHandover" }, { name: "SEO", tasks: "Audit\nKeywords" }, { name: "GHL", tasks: "Pipeline" }],
});
assert.equal(r.status, 200, JSON.stringify(r.data));

// validation
assert.equal((await call("POST", "/api/projects", { name: "" })).status, 400);
assert.equal((await call("POST", "/api/projects", { name: "X", briefUrl: "javascript:alert(1)" })).status, 400);

// create: tasks stored in Drive, NOTHING created in Trello, the fixed folders are made
const cardsBefore = board.cards.length;
r = await call("POST", "/api/projects", { name: "Acme Bakery", client: "Acme", createDrive: true });
assert.match(r.data.error, /Paste the latest/, "an old Apps Script says what to do");
scriptVersion = 5;
r = await call("POST", "/api/projects", { name: "Acme Bakery", createDrive: true });
assert.equal(r.status, 400);
assert.match(r.data.error, /Pick a client/);
r = await call("POST", "/api/projects", {
  name: "Acme Bakery", client: "Acme", categories: ["Website", "SEO", "Nonsense"], team: ["Ana", "Ben"],
  owners: { General: "Ana", Website: "Ana", SEO: "Ben" }, createDrive: true,
  checklists: { SEO: ["Audit", "Keywords", "Report"] },
});
assert.equal(r.status, 201, JSON.stringify(r.data));
const proj = r.data;
assert.equal(board.cards.length, cardsBefore);
assert.equal(proj.driveFolderUrl, "https://drive.google.com/drive/folders/drive1");
assert.deepEqual([proj.driveFolderId, proj.clientFolderId], ["drive1", "client1"]);
{
  const c = driveCalls.findLast((x) => x.action === "createProjectFolder");
  assert.deepEqual([c.parentId, c.client, c.prospect, c.name, c.folders], ["0AbCdEfGhIjKlUk9PVA", "Acme", false, "Acme Bakery", PROJECT_FOLDERS]);
}
// "Nonsense" is not in the library, so it becomes a custom (empty) list
assert.deepEqual(proj.categories.map((c) => [c.name, c.owner, c.total]), [["General", "Ana", 2], ["Website", "Ana", 2], ["SEO", "Ben", 3], ["Nonsense", "", 0]]);
assert.deepEqual(proj.tasks.filter((t) => t.category === "SEO").map((t) => t.name), ["Audit", "Keywords", "Report"]);
assert.ok(proj.tasks.every((t) => !t.done && !t.trello));
assert.equal((await call("POST", "/api/projects", { name: "acme bakery" })).status, 409);

// mark done / not done in the dashboard
const audit = proj.tasks.find((t) => t.name === "Audit");
r = await call("PATCH", `/api/projects/${proj.id}/tasks/${audit.id}`, { done: true });
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.equal(r.data.tasks.find((t) => t.id === audit.id).done, true);
assert.deepEqual([r.data.categories.find((c) => c.name === "SEO").done, r.data.percent], [1, 14]);
r = await call("PATCH", `/api/projects/${proj.id}/tasks/${audit.id}`, { done: false });
assert.equal(r.data.tasks.find((t) => t.id === audit.id).done, false);

// add to Trello: one card per task in Backlog, titled "Project - Category | Task"; never twice
const kickoff = proj.tasks.find((t) => t.name === "Kickoff");
r = await call("POST", `/api/projects/${proj.id}/trello`, { taskIds: [kickoff.id, audit.id] });
assert.equal(r.status, 200, JSON.stringify(r.data));
const newCards = board.cards.slice(cardsBefore);
assert.deepEqual(newCards.map((c) => [c.name, c.idList]), [["Acme - Acme Bakery - General | Kickoff", "list-backlog"], ["Acme - Acme Bakery - SEO | Audit", "list-backlog"]]);
assert.match(newCards[0].desc, /drive.google.com/);
const k2 = r.data.tasks.find((t) => t.id === kickoff.id);
assert.deepEqual([k2.trello.state, k2.trello.list], ["open", "Backlog"]);
await call("POST", `/api/projects/${proj.id}/trello`, { taskIds: [kickoff.id] });
assert.equal(board.cards.length, cardsBefore + 2);

// done syncs both ways for Trello tasks
r = await call("PATCH", `/api/projects/${proj.id}/tasks/${kickoff.id}`, { done: true });
assert.equal(newCards[0].dueComplete, true);
newCards[1].dueComplete = true; // completed in Trello
newCards[1].idList = "list-doing"; // and moved
r = await call("GET", "/api/dashboard");
let p = r.data.projects[0];
const a3 = p.tasks.find((t) => t.id === audit.id);
assert.deepEqual([a3.done, a3.trello.list], [true, "Doing"]);
newCards[1].closed = true; // archived in Trello
r = await call("GET", "/api/dashboard");
assert.equal(r.data.projects[0].tasks.find((t) => t.id === audit.id).trello.state, "missing");

// missing Backlog list gives a clear error and creates nothing
board.lists = board.lists.filter((l) => l.name !== "Backlog");
const launch = proj.tasks.find((t) => t.name === "Launch");
r = await call("POST", `/api/projects/${proj.id}/trello`, { taskIds: [launch.id] });
assert.equal(r.status, 400);
assert.match(r.data.error, /Backlog/);
board.lists.push({ id: "list-backlog", name: "Backlog" });
assert.equal((await call("POST", `/api/projects/${proj.id}/trello`, { taskIds: Array(21).fill(0).map((_, i) => `x${i}`) })).status, 200);

// add, rename, delete tasks; add to a new category
r = await call("POST", `/api/projects/${proj.id}/tasks`, { category: "SEO", names: "Backlinks\nSchema" });
assert.equal(r.status, 201, JSON.stringify(r.data));
assert.equal(r.data.categories.find((c) => c.name === "SEO").total, 5);
// add a task and send it straight to Trello
const before = board.cards.length;
r = await call("POST", `/api/projects/${proj.id}/tasks`, { category: "SEO", name: "Fix 404s", trello: true });
assert.equal(r.status, 201, JSON.stringify(r.data));
assert.equal(board.cards.length, before + 1);
assert.equal(board.cards.at(-1).name, "Acme - Acme Bakery - SEO | Fix 404s");
assert.equal(r.data.tasks.find((t) => t.name === "Fix 404s").trello.list, "Backlog");
// deleting a task deletes its Trello card for good
const fix = r.data.tasks.find((t) => t.name === "Fix 404s");
r = await call("DELETE", `/api/projects/${proj.id}/tasks/${fix.id}`);
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.ok(!r.data.tasks.some((t) => t.id === fix.id));
assert.ok(!board.cards.some((c) => c.id === fix.trelloCardId), "card should be deleted in Trello");
assert.equal(board.cards.length, before);
// card already gone in Trello: the dashboard delete still works
r = await call("POST", `/api/projects/${proj.id}/tasks`, { category: "SEO", name: "Gone card", trello: true });
const gone = r.data.tasks.find((t) => t.name === "Gone card");
board.cards = board.cards.filter((c) => c.id !== gone.trelloCardId);
r = await call("DELETE", `/api/projects/${proj.id}/tasks/${gone.id}`);
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.ok(!r.data.tasks.some((t) => t.id === gone.id));
// archived card is deleted too
r = await call("POST", `/api/projects/${proj.id}/tasks`, { category: "SEO", name: "Archived card", trello: true });
const arch = r.data.tasks.find((t) => t.name === "Archived card");
board.cards.find((c) => c.id === arch.trelloCardId).closed = true;
r = await call("GET", `/api/dashboard`);
assert.equal(r.data.projects.find((x) => x.id === proj.id).tasks.find((t) => t.id === arch.id).trello.state, "missing");
r = await call("DELETE", `/api/projects/${proj.id}/tasks/${arch.id}`);
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.ok(!board.cards.some((c) => c.id === arch.trelloCardId));
// Trello error: task is kept
r = await call("POST", `/api/projects/${proj.id}/tasks`, { category: "SEO", name: "Keep me", trello: true });
const keep = r.data.tasks.find((t) => t.name === "Keep me");
trelloDown = true;
r = await call("DELETE", `/api/projects/${proj.id}/tasks/${keep.id}`);
trelloDown = false;
assert.equal(r.status, 502);
assert.match(r.data.error, /task was kept/);
r = await call("DELETE", `/api/projects/${proj.id}/tasks/${keep.id}`);
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.ok(!board.cards.some((c) => c.id === keep.trelloCardId));
r = await call("POST", `/api/projects/${proj.id}/tasks`, { category: "Design", name: "Moodboard" });
assert.deepEqual(r.data.categories.map((c) => c.name), ["General", "Website", "SEO", "Nonsense", "Design"]);
const mood = r.data.tasks.find((t) => t.name === "Moodboard");
r = await call("PATCH", `/api/projects/${proj.id}/tasks/${mood.id}`, { name: "Moodboard v2" });
assert.equal(r.data.tasks.find((t) => t.id === mood.id).name, "Moodboard v2");
assert.equal((await call("PATCH", `/api/projects/${proj.id}/tasks/${mood.id}`, { name: " " })).status, 400);
r = await call("DELETE", `/api/projects/${proj.id}/tasks/${mood.id}`);
assert.ok(!r.data.tasks.some((t) => t.id === mood.id));
assert.equal((await call("POST", `/api/projects/${proj.id}/tasks`, { category: "SEO", names: "" })).status, 400);

// project details, owners, workload
r = await call("PATCH", `/api/projects/${proj.id}`, { team: ["Ana", "Cy"], owners: { SEO: "Cy" }, links: [{ label: "Figma", url: "https://figma.com/x" }, { label: "", url: "" }], status: "on hold" });
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.equal(r.data.tasks.length, 9);
r = await call("GET", "/api/dashboard");
p = r.data.projects[0];
assert.deepEqual(p.team, ["Ana", "Cy"]);
assert.equal(p.categories.find((c) => c.name === "SEO").owner, "Cy");
assert.deepEqual(p.links, [{ label: "Figma", url: "https://figma.com/x" }]);
const cy = r.data.workload.find((w) => w.name === "Cy");
assert.equal(cy.activeProjects, 0, "projects on hold don't count");
await call("PATCH", `/api/projects/${proj.id}`, { status: "active" });
r = await call("GET", "/api/dashboard");
assert.deepEqual(r.data.workload.filter((w) => w.name === "Cy").map((w) => [w.activeProjects, w.ownedLists, w.openTasks, w.projectNames]), [[1, 1, 4, ["Acme Bakery (Acme)"]]]);
assert.equal(r.data.workload.find((w) => w.name === "Ben").activeProjects, 0);

// Drive folder later needs a client
r = await call("POST", "/api/projects", { name: "No Drive Co", categories: ["GHL"], createDrive: false });
assert.deepEqual(r.data.categories.map((c) => c.name), ["General", "GHL"]);
assert.equal(r.data.driveFolderUrl, "");
{
  const id = r.data.id;
  assert.equal((await call("POST", `/api/projects/${id}/drive`, {})).status, 400);
  const c = await call("POST", "/api/clients", { name: "No Drive" });
  await call("PATCH", `/api/projects/${id}`, { clientId: c.data.id });
  r = await call("POST", `/api/projects/${id}/drive`);
  assert.equal(r.data.client, "No Drive");
}
assert.equal(r.data.driveFolderUrl, "https://drive.google.com/drive/folders/drive1");

// custom lists on create, then save one to the library
r = await call("POST", "/api/projects", {
  name: "Custom Co", categories: ["SEO", "Launch Party", "launch party"], checklists: { "Launch Party": "Book venue\nSend invites" },
});
assert.equal(r.status, 400);
r = await call("POST", "/api/projects", {
  name: "Custom Co", categories: ["Launch Party", "SEO"], checklists: { "Launch Party": "Book venue\nSend invites" }, owners: { "Launch Party": "Ana" },
});
assert.equal(r.status, 201, JSON.stringify(r.data));
assert.deepEqual(r.data.categories.map((c) => [c.name, c.owner]), [["General", ""], ["SEO", ""], ["Launch Party", "Ana"]]);
assert.deepEqual(r.data.tasks.filter((t) => t.category === "Launch Party").map((t) => t.name), ["Book venue", "Send invites"]);
r = await call("POST", "/api/library", { name: "Launch Party", tasks: "Book venue\nSend invites" });
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.equal(r.data.replaced, false);
assert.deepEqual(r.data.settings.lists.at(-1), { name: "Launch Party", tasks: ["Book venue", "Send invites"] });
r = await call("POST", "/api/library", { name: "launch party", tasks: ["Book venue", "Send invites", "Thank-you notes"] });
assert.equal(r.data.replaced, true);
r = await call("GET", "/api/dashboard");
assert.equal(r.data.settings.lists.filter((l) => l.name.toLowerCase() === "launch party").length, 1);
assert.equal(r.data.settings.lists.find((l) => l.name === "Launch Party").tasks.length, 3);
assert.equal((await call("POST", "/api/library", { name: " " })).status, 400);

// design types: settings round trip, new project with a type, add Design later with a type
{
  let d = await call("GET", "/api/dashboard");
  const lists = d.data.settings.lists.filter((l) => l.name !== "Design");
  lists.push({ name: "Design", types: [{ name: "Website", tasks: "Brief\nBuild" }, { name: "Web app", tasks: "Personas\nFlows\nHandoff" }, { name: "Mobile app", tasks: "Icon" }] });
  d = await call("PUT", "/api/settings", { ...d.data.settings, lists });
  assert.equal(d.status, 200, JSON.stringify(d.data));
  const ds = d.data.settings.lists.find((l) => l.name === "Design");
  assert.deepEqual(ds.tasks, ["Brief", "Build"]);
  assert.deepEqual(ds.types[1], { name: "Web app", tasks: ["Personas", "Flows", "Handoff"] });
  const dup = await call("PUT", "/api/settings", { ...d.data.settings, lists: [{ name: "Design", types: [{ name: "A", tasks: "x" }, { name: "a", tasks: "y" }] }] });
  assert.equal(dup.status, 400);

  let c = await call("POST", "/api/projects", { name: "Typed App", categories: ["Design"], types: { Design: "Web app" } });
  assert.equal(c.status, 201, JSON.stringify(c.data));
  assert.equal(c.data.categories.find((x) => x.name === "Design").type, "Web app");
  assert.deepEqual(c.data.tasks.filter((t) => t.category === "Design").map((t) => t.name), ["Personas", "Flows", "Handoff"]);
  c = await call("POST", "/api/projects", { name: "Typed Site", categories: ["Design"] });
  assert.equal(c.data.categories.find((x) => x.name === "Design").type, "Website");
  c = await call("POST", "/api/projects", { name: "Later Design" });
  c = await call("POST", `/api/projects/${c.data.id}/tasks`, { category: "Design", type: "Mobile app", names: "Icon" });
  assert.equal(c.status, 201, JSON.stringify(c.data));
  assert.equal(c.data.categories.find((x) => x.name === "Design").type, "Mobile app");
  // save to library updates only that type
  const lib = await call("POST", "/api/library", { name: "Design", type: "Mobile app", tasks: "Icon\nSplash" });
  const nd = lib.data.settings.lists.find((l) => l.name === "Design");
  assert.deepEqual(nd.types.map((t) => t.tasks.length), [2, 3, 2]);
  // existing projects are not rewritten by a Settings change
  const before = (await call("GET", "/api/dashboard")).data.projects.find((x) => x.name === "Typed App").tasks.length;
  const l2 = nd.types.map((t) => (t.name === "Web app" ? { ...t, tasks: [...t.tasks, "QA"] } : t));
  await call("PUT", "/api/settings", { ...lib.data.settings, lists: [...lib.data.settings.lists.filter((l) => l.name !== "Design"), { name: "Design", types: l2 }] });
  const after = (await call("GET", "/api/dashboard")).data.projects.find((x) => x.name === "Typed App").tasks.length;
  assert.equal(after, before);
}

// bad ids
// ---- renaming a project ----
{
  const keep = JSON.stringify(driveData);
  const made = async (name) => (await call("POST", "/api/projects", { name, createDrive: false })).data;
  const a = await made("First name"), b = await made("Other one");
  const rename = (p, name) => call("PATCH", `/api/projects/${p.id}`, { name });
  assert.equal((await rename(a, " ")).status, 400);
  assert.equal((await rename(a, "other ONE")).status, 409);
  assert.equal((await rename(a, "First Name")).data.name, "First Name", "only the capitals changed");
  // Without a folder in Drive the old name is free again.
  assert.equal((await rename(a, "Second | name")).data.name, "Second - name");
  assert.equal((await rename(b, "First name")).status, 200);
  // With one, a new project of that name would end up in the same folder.
  await call("PATCH", `/api/projects/${b.id}`, { driveFolderUrl: "https://drive.google.com/drive/folders/abcdefghij1" });
  assert.equal((await rename(b, "Third name")).data.driveFolderUrl, "https://drive.google.com/drive/folders/abcdefghij1");
  let x = await call("POST", "/api/projects", { name: "first name", createDrive: false });
  assert.equal(x.status, 409); assert.match(x.data.error, /Third name/);
  assert.equal((await rename(a, "First name")).status, 409);
  assert.equal((await rename(b, "First name")).status, 200, "it can have its own old name back");
  driveData = JSON.parse(keep);
}

assert.equal((await call("PATCH", "/api/projects/zz", {})).status, 400);
assert.equal((await call("PATCH", "/api/projects/aaaaaaaa-0000", {})).status, 404);
assert.equal((await call("PATCH", `/api/projects/${proj.id}/tasks/nope`, { done: true })).status, 404);

// project or prospect tag, and the website
{
  driveData.projects.push({ id: "old-entry-1", name: "Old entry", tasks: [] });
  let x = await call("GET", "/api/dashboard");
  assert.equal(x.data.projects.find((p) => p.id === "old-entry-1").kind, "project", "old entries are projects");
  x = await call("POST", "/api/projects", { name: "Acme pitch", status: "prospect", client: "Acme", website: "www.acme.com/", createDrive: true });
  assert.equal(x.status, 201, JSON.stringify(x.data));
  assert.equal(x.data.kind, "prospect");
  assert.equal(x.data.website, "https://www.acme.com");
  const before = x.data;
  assert.equal(driveCalls.findLast((c) => c.action === "createProjectFolder").prospect, true);
  signFails = true;
  assert.equal((await call("PATCH", `/api/projects/${before.id}`, { status: "active" })).status, 502);
  x = await call("GET", "/api/dashboard");
  assert.equal(x.data.projects.find((p) => p.id === before.id).kind, "prospect", "the tag stays when the move fails");
  signFails = false;
  x = await call("PATCH", `/api/projects/${before.id}`, { status: "active" });
  assert.equal(driveCalls.findLast((c) => c.action === "signClient").clientFolderId, "client1");
  const signs = () => driveCalls.filter((c) => c.action === "signClient").length;
  const count = signs();
  await call("PATCH", `/api/projects/${before.id}`, { status: "active" });
  assert.equal(signs(), count, "saving a project again moves nothing");
  // a new folder link replaces the saved folder id
  const y = await call("PATCH", `/api/projects/${before.id}`, { driveFolderUrl: "https://drive.google.com/drive/folders/other123456" });
  assert.equal(y.data.driveFolderId, "");
  driveData.projects.find((p) => p.id === before.id).driveFolderId = before.driveFolderId;
  driveData.projects.find((p) => p.id === before.id).driveFolderUrl = before.driveFolderUrl;
  assert.deepEqual(x.data, { ...before, kind: "project", status: "active" }, "converting changes only the tag");
  x = await call("PATCH", `/api/projects/${before.id}`, { client: "Acme" });
  assert.equal(x.data.kind, "project");
  assert.equal((await call("PATCH", `/api/projects/${before.id}`, { status: "nope" })).status, 400);
  for (const website of ["not a site", "javascript:alert(1)", "ftp://acme.com", "acme", "me@acme.com", "1.2"]) assert.equal((await call("PATCH", `/api/projects/${before.id}`, { website })).status, 400, website);
  assert.equal((await call("PATCH", `/api/projects/${before.id}`, { website: "" })).data.website, "");
}

// service tags
{
  driveData.projects.push({ id: "old-entry-2", name: "Old SEO entry", categories: [{ name: "General" }, { name: "Webflow" }, { name: "Design" }, { name: "SEO" }], tasks: [] });
  let x = await call("GET", "/api/dashboard");
  assert.deepEqual(x.data.projects.find((p) => p.id === "old-entry-2").services, ["SEO", "Website"], "old entries follow their lists");
  x = await call("PATCH", "/api/projects/old-entry-2", { services: ["GHL", "Care", "SEO", "QA", "General"] });
  assert.deepEqual(x.data.services, ["SEO", "GHL", "Care"], "the usual order, then others; QA and General aren't services");
  x = await call("PATCH", "/api/projects/old-entry-2", { services: [] });
  assert.deepEqual(x.data.services, [], "no services stays empty");
  x = await call("POST", "/api/projects", { name: "SEO pitch", status: "prospect", categories: ["SEO"] });
  assert.deepEqual(x.data.services, ["SEO"]);
  assert.deepEqual([[], ["SEO"], ["SEO", "GHL"], SERVICES, ["SEO", "Website", "GHL"], ["Website", "Design"], [...SERVICES, "Care"]].map(servicesLabel),
    ["", "SEO only", "SEO + GHL", "All services", "All services", "Website + Design", "All services + Care"]);

  // a new service brings its list, once; taking it off keeps the list and its tasks
  x = await call("GET", "/api/dashboard");
  const seoSteps = x.data.settings.lists.find((l) => l.name === "SEO").tasks;
  x = await call("POST", "/api/projects", { name: "Service entry", categories: ["GHL"], services: ["GHL"] });
  const id = x.data.id, cards = board.cards.length;
  x = await call("PATCH", `/api/projects/${id}`, { services: ["GHL", "SEO", "Design"], types: { Design: "Mobile app" }, owners: { GHL: "Ana" } });
  assert.equal(x.status, 200, JSON.stringify(x.data));
  assert.deepEqual(x.data.services, ["SEO", "Design", "GHL"]);
  assert.deepEqual(x.data.categories.map((c) => [c.name, c.owner, c.type]), [["General", "", ""], ["GHL", "Ana", ""], ["SEO", "", ""], ["Design", "", "Mobile app"]]);
  assert.deepEqual(x.data.tasks.filter((t) => t.category === "SEO").map((t) => t.name), seoSteps);
  assert.equal(board.cards.length, cards, "nothing goes to Trello");
  const total = x.data.tasks.length;
  x = await call("PATCH", `/api/projects/${id}`, { services: ["GHL"] });
  assert.deepEqual([x.data.services, x.data.tasks.length, x.data.categories.length], [["GHL"], total, 4]);
  x = await call("PATCH", `/api/projects/${id}`, { services: ["GHL", "SEO"] });
  assert.equal(x.data.tasks.length, total, "the list is still there, so nothing is added");
  // a save that stopped after adding tasks doesn't add them twice
  x = await call("POST", "/api/projects", { name: "Half saved", categories: [], services: [] });
  driveData.projects.find((p) => p.id === x.data.id).tasks.push({ id: "half1", category: "SEO", name: seoSteps[0], done: false });
  x = await call("PATCH", `/api/projects/${x.data.id}`, { services: ["SEO"] });
  assert.equal(x.data.tasks.filter((t) => t.category === "SEO").length, seoSteps.length);
  // saving something else changes no tag and no list
  const plain = (await call("GET", "/api/dashboard")).data.projects.find((p) => p.id === "old-webflow-1" || p.id === "old-entry-1");
  x = await call("PATCH", `/api/projects/${plain.id}`, { services: plain.services, notes: "hi" });
  assert.deepEqual([x.data.services, x.data.categories, x.data.tasks], [plain.services, plain.categories, plain.tasks]);
  // adding a list from Settings adds the service, a one-off list doesn't
  x = await call("POST", `/api/projects/${plain.id}/tasks`, { category: "SEO", names: "Audit" });
  assert.ok(x.data.services.includes("SEO"));
  x = await call("POST", `/api/projects/${plain.id}/tasks`, { category: "One-off", names: "Do it" });
  assert.ok(!x.data.services.includes("One-off"));
}

// entries, settings and tasks saved when Website was called Webflow
{
  const keepSettings = driveData.settings;
  driveData.settings = { team: ["Ana"], subfolders: [], lists: [{ name: "General", tasks: ["Kickoff"] }, { name: "Webflow", tasks: ["Build", "Launch"] }, { name: "SEO", tasks: ["Audit"] }] };
  const old = { id: "old-webflow-1", name: "Old Webflow entry", categories: [{ name: "General", owner: "" }, { name: "Webflow", owner: "Ana" }],
    tasks: [{ id: "a1", category: "Webflow", name: "Build", done: true, trelloCardId: "gone", trelloUrl: "https://trello.com/c/1" }, { id: "a2", category: "Webflow", name: "Launch", done: false }] };
  driveData.projects.push(JSON.parse(JSON.stringify(old)));
  const find = (x) => x.data.projects.find((p) => p.id === old.id);
  const cards = board.cards.length;
  let x = await call("GET", "/api/dashboard");
  assert.deepEqual(x.data.settings.lists.map((l) => [l.name, l.tasks.length]), [["General", 1], ["Website", 2], ["SEO", 1]]);
  let p = find(x);
  assert.deepEqual(p.categories.map((c) => [c.name, c.owner, c.done, c.total]), [["General", "", 0, 0], ["Website", "Ana", 1, 2]]);
  assert.deepEqual([p.services, p.platform], [["Website"], "Webflow"]);
  assert.deepEqual(p.tasks.map((t) => [t.id, t.trelloCardId]), [["a1", "gone"], ["a2", ""]]);
  // saving the lists under the new name keeps the tasks and the platform
  await call("PATCH", `/api/projects/${old.id}`, { owners: { Website: "Ben" } });
  x = await call("POST", `/api/projects/${old.id}/tasks`, { category: "Website", name: "New step" });
  assert.deepEqual(x.data.categories.map((c) => [c.name, c.owner, c.total]), [["General", "", 0], ["Website", "Ben", 3]]);
  assert.equal(x.data.platform, "Webflow");
  x = await call("PATCH", `/api/projects/${old.id}`, { platform: "WordPress" });
  assert.equal(x.data.platform, "WordPress");
  assert.equal(board.cards.length, cards, "no Trello card is made");
  assert.ok(!calls.slice(-20).some((c) => c.startsWith("PUT /1/cards")), "no Trello card is renamed");
  // a library that already has both lists keeps every step, once
  driveData.settings.lists.push({ name: "Website", tasks: ["Launch", "Own step"] });
  x = await call("GET", "/api/dashboard");
  assert.equal(x.status, 200, JSON.stringify(x.data));
  assert.deepEqual(x.data.settings.lists.filter((l) => l.name === "Website").map((l) => l.tasks), [["Build", "Launch", "Own step"]]);
  driveData.settings = keepSettings;
  // a Design list for an app isn't a website
  x = await call("POST", "/api/projects", { name: "App design", categories: ["Design"], types: { Design: "Web app" } });
  assert.deepEqual([x.data.services, x.data.platform], [[], ""]);
}

// ---------- scans from Seekr and Supertool ----------
{
  driveData.projects.push({ id: "scan-project-1", name: "Birch Dental", website: "https://birch.example", categories: [{ name: "Website" }], tasks: [], driveFolderUrl: "https://drive.google.com/drive/folders/folder12345" });
  const base = "/api/projects/scan-project-1";
  const get = async () => (await call("GET", `${base}/qa`)).data;

  let x = await call("GET", "/dashboard/api/projects");
  assert.equal(x.status, 200);
  const item = x.data.projects.find((p) => p.id === "scan-project-1");
  assert.deepEqual([item.name, item.website, item.kind, item.platform], ["Birch Dental", "https://birch.example", "project", ""]);
  assert.equal(item.tasks, undefined, "the list leaves tasks out");

  // files
  const send = async (q, bytes) => {
    const res = await handle(new Request(`http://localhost${base}/scan-files?${new URLSearchParams(q)}`, { method: "POST", body: bytes }), env);
    return { status: res.status, data: await res.json() };
  };
  const q = { tool: "seekr", folder: "2026-12-30 1405 birch.example full", name: "Birch/report.pdf" };
  scriptVersion = 3;
  x = await send(q, "PDFDATA");
  assert.equal(x.status, 502, "an old Apps Script says what to do");
  assert.match(x.data.error, /Paste the latest/);
  scriptVersion = 5;
  x = await send(q, "PDFDATA");
  assert.equal(x.status, 201, JSON.stringify(x.data));
  let sent = driveCalls.findLast((c) => c.action === "saveFile");
  assert.deepEqual([sent.folderId, sent.path, sent.name, sent.mimeType], ["folder12345", "05 QA/2026-12-30 1405 birch.example full", "Birch-report.pdf", "application/pdf"]);
  assert.equal(Buffer.from(sent.data, "base64").toString(), "PDFDATA");
  await send({ ...q, tool: "supertool", folder: "../a/b", name: "r.csv" }, "a,b");
  sent = driveCalls.findLast((c) => c.action === "saveFile");
  assert.equal(sent.path, "02 Research and audits/..-a-b");
  assert.equal((await send({ ...q, tool: "other" }, "x")).status, 400);
  assert.equal((await send({ ...q, name: "x.exe" }, "x")).status, 400);
  assert.equal((await send(q, "")).status, 400);
  assert.equal((await send(q, new Uint8Array(4_300_001))).status, 413);
  driveData.projects.find((p) => p.id === "scan-project-1").driveFolderUrl = "";
  assert.equal((await send(q, "x")).status, 409);

  // QA tasks: one per problem type, never twice
  const add = (items, more = {}) => call("POST", `${base}/qa`, { site: "birch.example", link: "https://overseer.example/seekr/scans/s1", scannedAt: "2026-01-01T00:00:00.000Z", items, ...more });
  const alt = { key: "a11y-image-alt|Missing alt text", name: "Missing alt text (12 places)" };
  const link = { key: "broken-link|Broken link", name: "Broken link (1 place)" };
  x = await add([alt, alt]);
  assert.equal(x.status, 201, JSON.stringify(x.data));
  assert.equal(x.data.added, 1);
  assert.deepEqual(x.data.tasks.map((t) => [t.category, t.name, t.done, t.link]), [["QA", alt.name, false, "https://overseer.example/seekr/scans/s1"]]);
  assert.equal(x.data.tasks[0].trello, null);
  x = await add([alt, link], { trello: true });
  assert.equal(x.data.added, 1, "the open one is skipped");
  assert.equal(x.data.tasks[1].trello.list, "Backlog");
  assert.match(board.cards.at(-1).name, /^Birch Dental - QA \| Broken link/);
  assert.match(board.cards.at(-1).desc, /seekr\/scans\/s1/);

  // done in the dashboard, and done in Trello
  await call("PATCH", `${base}/tasks/${x.data.tasks[0].id}`, { done: true });
  board.cards.at(-1).dueComplete = true;
  let t = (await get()).tasks;
  assert.deepEqual(t.map((y) => y.done), [true, true]);
  assert.ok(t.every((y) => y.doneAt > "2026-01-01"), "the time it was done is kept");
  assert.equal((await add([alt])).data.added, 0, "done after this scan, so it waits for the next one");
  assert.equal((await add([alt], { scannedAt: "2999-01-01T00:00:00.000Z" })).data.added, 1, "back in a later scan, so it is added again");
  await call("PATCH", `${base}/tasks/${t[0].id}`, { done: false });
  assert.equal((await get()).tasks[0].doneAt, "");
  assert.equal((await add([alt], { link: "javascript:alert(1)" })).status, 400);

  // dated notes
  await call("PATCH", base, { addScanNote: "Previously WordPress, now Webflow" });
  await call("PATCH", base, { addScanNote: "Second note" });
  const notes = (await get()).project.scanNotes;
  assert.deepEqual(notes.map((y) => y.text), ["Previously WordPress, now Webflow", "Second note"]);
  assert.match(notes[0].date, /^\d{4}-\d\d-\d\d$/);
}

// ---------- editing checklists in Settings ----------
{
  const saved = [{ name: "General", tasks: ["Kickoff"] }, { name: "SEO", tasks: ["Audit", "Keywords", "Report"] },
    { name: "Design", tasks: ["Brief"], types: [{ name: "Website", tasks: ["Brief"] }, { name: "Web app", tasks: ["Personas"] }] }];
  const none = { added: [], deleted: [], removed: [], renamed: [] };
  let d = toDraft(saved);
  assert.deepEqual(draftChanges(saved, d), none);
  assert.deepEqual(fromDraft(d)[1], saved[1]);
  // renaming and moving items is neither an add nor a delete
  d[1].parts[0].items[0].text = "Full audit";
  d[1].parts[0].items.reverse();
  assert.deepEqual(draftChanges(saved, d), none);
  assert.deepEqual(fromDraft(d)[1].tasks, ["Report", "Keywords", "Full audit"]);
  // a delete with a new item in its place is still a delete and an add
  d = toDraft(saved);
  d[1].parts[0].items.splice(1, 1, newRow("Schema"), newRow("  "));
  d[2].parts[1].items.push(newRow("Flows"));
  assert.deepEqual(draftChanges(saved, d), { ...none, added: [{ list: "SEO", type: "", steps: ["Schema"] }, { list: "Design", type: "Web app", steps: ["Flows"] }], deleted: [{ list: "SEO", type: "", steps: ["Keywords"] }] });
  // deleting an item and typing it again changes nothing
  d = toDraft(saved);
  d[1].parts[0].items.splice(0, 1, newRow("audit"));
  assert.deepEqual(draftChanges(saved, d), none);
  // lists: rename, remove, new
  d = toDraft(saved);
  d[1].name = "Search";
  d.splice(2, 1);
  d.push({ ...newList(), name: "Launch" });
  assert.deepEqual(draftChanges(saved, d), { ...none, removed: ["Design"], renamed: [{ from: "SEO", to: "Search" }] });

  // new items reach current projects that use the list, once, not ticked, not on Trello
  const keep = driveData;
  const cat = (...names) => names.map((name) => ({ name }));
  const seo = (id, more) => ({ id, name: id, categories: cat("General", "SEO"), tasks: [{ id: `${id}-1`, category: "SEO", name: "Audit", done: true }], ...more });
  driveData = {
    settings: { team: [], subfolders: [], lists: [saved[0], { name: "SEO", tasks: ["Audit", "Schema"] }, saved[2]] },
    projects: [seo("active-1"), seo("onhold-1", { status: "on hold" }), seo("finished-1", { status: "done" }), seo("hasit-1", { tasks: [{ id: "h1", category: "SEO", name: "schema", done: true }] }),
      { id: "design-1", name: "design-1", categories: [{ name: "Design", type: "Web app" }], tasks: [] }, { id: "design-2", name: "design-2", categories: cat("Design"), tasks: [] }],
  };
  const cards = board.cards.length;
  const added = [{ list: "SEO", type: "", steps: ["Schema"] }];
  let x = await call("POST", "/api/checklists/add-to-projects", { added });
  assert.deepEqual(x.data, { updated: ["active-1", "onhold-1"], failed: [] });
  assert.deepEqual(driveData.projects.map((p) => p.tasks.length), [2, 2, 1, 1, 0, 0]);
  const got = driveData.projects[0].tasks;
  assert.deepEqual([got[0].done, got[1].category, got[1].name, got[1].done, got[1].trelloCardId], [true, "SEO", "Schema", false, ""]);
  x = await call("POST", "/api/checklists/add-to-projects", { added });
  assert.deepEqual(x.data.updated, [], "running it again adds nothing");
  x = await call("POST", "/api/checklists/add-to-projects", { added: [{ list: "Design", type: "Website", steps: ["Brief"] }] });
  assert.deepEqual(x.data.updated, ["design-2"], "only the matching type; no type means the first one");

  // removing a list takes its tasks and Trello cards, and adding it back starts fresh
  await call("POST", "/api/projects/active-1/trello", { taskIds: got.map((t) => t.id) });
  assert.equal(board.cards.length, cards + 2);
  trelloDown = true;
  x = await call("POST", "/api/projects/active-1/lists/remove", { name: "SEO" });
  trelloDown = false;
  assert.match(x.data.error, /2 Trello cards/);
  assert.equal(x.data.project.tasks.length, 2, "tasks are kept when Trello fails");
  assert.ok(x.data.project.categories.some((c) => c.name === "SEO"));
  x = await call("POST", "/api/projects/active-1/lists/remove", { name: "SEO" });
  assert.equal(x.data.error, "");
  assert.deepEqual([x.data.project.tasks, x.data.project.categories.map((c) => c.name), x.data.project.services], [[], ["General"], []], "the service goes with its list");
  x = await call("PATCH", "/api/projects/active-1", { services: ["SEO"] });
  assert.deepEqual(x.data.tasks.map((t) => t.name), ["Audit", "Schema"], "picking the service again brings the latest list");
  await call("POST", "/api/projects/active-1/lists/remove", { name: "SEO" });
  assert.equal(board.cards.length, cards);
  assert.equal((await call("POST", "/api/projects/active-1/lists/remove", { name: "SEO" })).status, 404);
  assert.equal((await call("POST", "/api/projects/active-1/lists/remove", { name: "General" })).status, 400);
  x = await call("POST", "/api/projects/active-1/tasks", { category: "SEO", names: ["Audit", "Schema"] });
  assert.deepEqual(x.data.tasks.map((t) => [t.name, t.done]), [["Audit", false], ["Schema", false]]);

  // saved copies of the old Webflow lines become generic; edited lines and project tasks stay
  driveData.settings.lists = [saved[0], { name: "Website", tasks: ["[SAMPLE] Set up Webflow project and site plan", "Set up Webflow project and logins"] },
    { name: "Design", types: [{ name: "Website", tasks: ["Build: Build the website (Webflow by default)"] }] }];
  driveData.projects[0].tasks = [{ id: "w1", category: "Website", name: "[SAMPLE] Set up Webflow project and site plan" }];
  x = await call("GET", "/api/dashboard");
  assert.deepEqual(x.data.settings.lists[1].tasks, ["[SAMPLE] Set up the website project and site plan", "Set up Webflow project and logins"]);
  assert.deepEqual(x.data.settings.lists[2].types[0].tasks, ["Build: Build the website"]);
  assert.match(x.data.projects[0].tasks[0].name, /Webflow/);
  driveData = keep;
}

// ---- what the missing settings banner reads ----
{
  const keep = driveData;
  const setup = async (e) => (await handle(new Request("https://x.test/dashboard/api/setup"), e)).json();
  driveData = { projects: [] };
  assert.deepEqual(await setup(env), { missing: ["drive_parent"], unknown: false });
  driveData = { projects: [], settings: { team: [], lists: [{ name: "General", tasks: ["A"] }], driveParent: "https://drive.google.com/drive/folders/abcdefghij123" } };
  assert.deepEqual(await setup(env), { missing: [], unknown: false });
  assert.deepEqual(await setup({ ...env, TRELLO_KEY: "", DRIVE_SECRET: "" }), { missing: ["trello_key", "drive_secret"], unknown: false });
  assert.deepEqual(await setup({ ...env, DRIVE_SECRET: "wrong" }), { missing: [], unknown: true }, "a failed lookup is not a missing link");
  driveData = keep;
}

console.log(`All API tests passed (${calls.length} fake API calls).`);
