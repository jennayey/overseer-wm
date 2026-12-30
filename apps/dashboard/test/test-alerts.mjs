// Google Chat alerts against a fake Chat, Trello and Apps Script. Usage: node test/test-alerts.mjs
import assert from "node:assert/strict";
import { ALERTS, DEFAULT_FINISHED, DEFAULT_MONTH, WEEK, chatParts, fill, tagsAll, whenLabel } from "@overseer/dashboard-kit/alert-text.js";
import { alertFinished, alertMessage, alertMonth, cleanWebhook, isDay, monthMessage, readAlerts, teamClock } from "../lib/alerts.js";
import { handle } from "../lib/core.js";

const HOOK = "https://chat.googleapis.com/v1/spaces/AAA/messages?key=k1&token=t-secret";
const data = { projects: [] };
const cards = [];
let sent = [], chatStatus = 200;
globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  const ok = (d) => new Response(JSON.stringify(d));
  if (u.hostname === "chat.googleapis.com") {
    assert.equal(u.href, HOOK);
    if (chatStatus === 200) sent.push(JSON.parse(opts.body).text);
    return new Response("{}", { status: chatStatus });
  }
  if (u.hostname === "api.trello.com") return ok(u.pathname.endsWith("/cards") ? cards : u.pathname.endsWith("/lists") ? [{ id: "l", name: "Backlog" }] : { name: "Board", url: "x" });
  const b = JSON.parse(opts.body);
  const p = data.projects.find((x) => x.id === b.id);
  const copy = (x) => JSON.parse(JSON.stringify(x));
  if (b.action === "getData") return ok({ ok: true, version: 7, data: copy(data) });
  if (b.action === "createProject") data.projects.push(copy(b.project));
  if (b.action === "updateProject") Object.assign(p, copy(b.fields));
  if (b.action === "addTasks") p.tasks = [...(p.tasks || []), ...copy(b.tasks)];
  if (b.action === "deleteTask") p.tasks = p.tasks.filter((t) => t.id !== b.taskId);
  if (b.action === "updateTasks") for (const x of b.updates) Object.assign(p.tasks.find((t) => t.id === x.taskId), x.fields);
  return ok({ ok: true, project: p ? copy(p) : null });
};
const env = { TRELLO_KEY: "k", TRELLO_TOKEN: "t", TRELLO_BOARD_ID: "b", DRIVE_SCRIPT_URL: "https://script.google.com/x/exec", DRIVE_SECRET: "s", OVERSEER_URL: "https://home.test/", CRON_SECRET: "cron-secret" };
const call = async (method, path, body, headers = {}) => {
  const res = await handle(new Request(`http://zone.test${path}`, { method, headers, body: body && JSON.stringify(body) }), env);
  return { status: res.status, data: await res.json() };
};
const cron = () => call("GET", "/dashboard/api/cron/alerts", undefined, { authorization: "Bearer cron-secret" });
const take = () => { const x = sent; sent = []; return x; };
const task = (id, done = false, more = {}) => ({ id, category: "General", name: id, done, ...more });
const quiet = async (fn) => { const e = console.error; const seen = []; console.error = (...x) => seen.push(x.join(" ")); try { await fn(); } finally { console.error = e; } return seen; };

// only real webhook links are accepted, and nothing extra is kept
assert.equal(cleanWebhook(` ${HOOK}&threadKey=x#y `), HOOK);
for (const bad of ["x", "http://chat.googleapis.com/v1/spaces/A/messages?key=k&token=t", "https://chat.googleapis.com.evil.test/v1/spaces/A/messages?key=k&token=t",
  "https://evil.test/v1/spaces/A/messages?key=k&token=t", "https://a@chat.googleapis.com/v1/spaces/A/messages?key=k&token=t", "https://chat.googleapis.com/v1/spaces/A/messages?key=k", "https://chat.googleapis.com/v1/spaces/A/members?key=k&token=t"]) assert.throws(() => cleanWebhook(bad), /isn't a Google Chat/, bad);

// The clock of this run can be anything, so the monthly reminder is off and work hours are all day for now.
data.projects.push({ id: "old-done", name: "Old", client: "Acme", status: "active", tasks: [task("o1", true)] },
  { id: "proj-one", name: "Site <b>|*x*", client: "Acme", status: "active", tasks: [task("a1", true), task("a2")] });
assert.equal((await call("PUT", "/api/alerts", { webhook: "https://evil.test" })).status, 400);
let r = await call("PUT", "/api/alerts", { webhook: HOOK });
assert.deepEqual([r.status, r.data.connected, r.data.hint, r.data.month, r.data.finished], [200, true, "cret", DEFAULT_MONTH, DEFAULT_FINISHED]);
r = await call("PUT", "/api/alerts", { month: { ...DEFAULT_MONTH, on: false, text: ALERTS.month.text } });
assert.equal(r.data.month.text, "", "the default text is not stored");
const allDay = { on: true, text: "", weekdays: WEEK, start: "00:00", end: "23:30" };
const midnight = () => teamClock().time >= "23:30"; // the one half hour these checks can't run in
if (midnight()) { console.log("alerts: skipped, it is almost midnight in Manila"); process.exit(0); }
assert.equal((await call("PUT", "/api/alerts", { finished: allDay })).status, 200);
for (const body of [{}, { month: { ...DEFAULT_MONTH, time: "09:10" } }, { month: { ...DEFAULT_MONTH, days: 0 } }, { month: { ...DEFAULT_MONTH, text: "{clinet}" } },
  { finished: { ...allDay, weekdays: [] } }, { finished: { ...allDay, start: "18:00", end: "09:00" } }]) assert.equal((await call("PUT", "/api/alerts", body)).status, 400, JSON.stringify(body));

// the link never reaches the browser, and the record is not a project
r = await call("GET", "/api/dashboard");
assert.ok(!JSON.stringify(r.data).includes("t-secret"));
assert.deepEqual(r.data.projects.map((p) => p.id), ["old-done", "proj-one"]);
assert.deepEqual(take(), [], "a project that was finished before is not news");

// ticking the last task sends one message; ticking again, the dashboard and the schedule stay quiet
const tick = (done, id = "a2", project = "proj-one") => call("PATCH", `/api/projects/${project}/tasks/${id}`, { done });
await tick(true);
assert.deepEqual(take(), ["<https://home.test/dashboard/projects/proj-one|Acme - Site b x> reached 100%. Tasks done: 2."]);
await tick(false); await tick(true); await call("GET", "/api/dashboard"); assert.equal((await cron()).status, 200);
assert.deepEqual(take(), []);
// a task added later makes it news again, also after another one was deleted
await call("DELETE", "/api/projects/proj-one/tasks/a1"); await call("GET", "/api/dashboard");
data.projects[1].tasks.push(task("a3", false, { trelloCardId: "c1" }));
cards.push({ id: "c1", dueComplete: true, idList: "l" });
await cron(); // completed in Trello, found by the schedule
assert.equal(take().length, 1);
// 199 of 200 rounds to 100% but isn't finished
data.projects.push({ id: "big-one", name: "Big", status: "active", tasks: Array.from({ length: 200 }, (_, i) => task(`b${i}`, i > 0)) });
await cron(); assert.deepEqual(take(), []);

// when Chat fails the task is still saved, nothing secret is logged, and the next run tries again
chatStatus = 404;
const logged = await quiet(async () => { assert.equal((await tick(true, "b0", "big-one")).status, 200); });
assert.match(logged.join(), /404/); assert.ok(!logged.join().includes("t-secret"));
r = await cron(); assert.equal(r.status, 502); assert.ok(!r.data.error.includes("t-secret"));
chatStatus = 200;
await cron(); assert.equal(take().length, 1); await cron(); assert.deepEqual(take(), []);

// two checks at the same moment send one message
const site = "https://home.test";
const finished = { id: "twin", name: "Twin", client: "", status: "active", total: 1, done: 1 };
const same = readAlerts(data.projects);

await Promise.all([alertFinished(env, same, [finished], site), alertFinished(env, same, [finished], site)]);
assert.equal(take().length, 1);

// while the alert is off nothing is sent, and turning it on doesn't bring up old news
await call("PUT", "/api/alerts", { finished: { ...allDay, on: false } });
data.projects.push({ id: "silent", name: "Silent", status: "active", tasks: [task("s1", true)] });
await cron(); await call("PUT", "/api/alerts", { finished: { ...allDay, text: "{project} is done, {client}" } }); await cron();
assert.deepEqual(take(), []);
data.projects.push({ id: "custom", name: "{client}", client: "Bo", status: "active", tasks: [task("u1", true)] });
await cron(); assert.deepEqual(take(), ["{client} is done, Bo"]);

// outside work hours a finished project waits, also when it is marked Done meanwhile
const late = { id: "late", name: "Late", client: "", status: "done", total: 1, done: 1 };
const work = async (now) => { await alertFinished(env, { ...readAlerts(data.projects), finished: DEFAULT_FINISHED }, [late], site, new Date(now)); return take().length; };
// Friday 6 PM, Saturday noon, Monday 8:30, Monday 9:00, Monday 9:30
assert.deepEqual([await work("2027-01-08T10:00:00Z"), await work("2027-01-09T04:00:00Z"), await work("2027-01-11T00:30:00Z"), await work("2027-01-11T01:00:00Z"), await work("2027-01-11T01:30:00Z")], [0, 0, 0, 1, 0]);

// your own messages: add, edit, delete, and what a save refuses
const logs = { name: "Time logs", text: "Log your time for {day}, {date}.", time: "17:00", repeat: "week", weekdays: [5, 1, 1] };
for (const bad of [{ name: " " }, { text: "" }, { text: "{project}" }, { time: "5 PM" }, { weekdays: [] }, { repeat: "month", dates: [32] }, { id: "gone" }]) assert.ok([400, 404].includes((await call("PUT", "/api/alerts", { message: { ...logs, ...bad } })).status), JSON.stringify(bad));
r = await call("PUT", "/api/alerts", { message: logs });
let [mine] = r.data.messages;
assert.deepEqual([mine.weekdays, mine.on, "from" in mine], [[1, 5], true, false]);
r = await call("PUT", "/api/alerts", { message: { ...mine, repeat: "month", dates: [31, 1] } });
assert.deepEqual([r.data.messages.length, r.data.messages[0].id === mine.id, r.data.messages[0].dates], [1, true, [1, 31]]);
assert.equal((await call("PUT", "/api/alerts", { remove: mine.id })).data.messages.length, 0);

// it goes out once on its day, up to 2 hours late, and not for a time that had passed when it was saved
mine = { ...mine, from: "2027-01-03 10:00" };
const own = async (now, more = {}) => { await alertMessage(env, readAlerts(data.projects), { ...mine, ...more }, site, new Date(now)); return take(); };
assert.deepEqual(await own("2027-01-04T08:30:00Z"), []); // Monday 4:30 PM
assert.deepEqual(await own("2027-01-04T09:00:00Z", { on: false }), []);
assert.deepEqual(await own("2027-01-04T09:30:00Z", { from: "2027-01-04 17:10" }), []);
assert.deepEqual(await own("2027-01-04T09:00:00Z"), ["Log your time for Monday, January 4, 2027."]);
assert.deepEqual(await own("2027-01-04T09:30:00Z"), []);
assert.deepEqual(await own("2027-01-05T09:00:00Z"), []); // Tuesday
assert.deepEqual(await own("2027-01-08T11:30:00Z"), []); // Friday 7:30 PM is too late
assert.equal((await own("2027-01-11T09:30:00Z")).length, 1); // a missed run is made up for
assert.equal(readAlerts(data.projects).log.filter((x) => x.about === `message:${mine.id}`).length, 1, "the log doesn't grow");
const dates = (list) => ({ repeat: "month", dates: list });
assert.deepEqual([isDay(dates([31]), "2027-02-28"), isDay(dates([30, 31]), "2027-04-30"), isDay(dates([31]), "2027-04-29"), isDay(dates([28]), "2027-02-28"), isDay(dates([31]), "2028-02-28"), isDay(dates([31]), "2028-02-29")], [true, true, false, true, false, true]);
assert.deepEqual([whenLabel("month", DEFAULT_MONTH), whenLabel("finished", DEFAULT_FINISHED), whenLabel("message", mine), whenLabel("message", { ...dates([1, 22, 13]), time: "00:30" })],
  ["3 days before a new month, 9:00 AM", "When it happens. Monday to Friday, 9:00 AM to 6:00 PM", "Every Monday and Friday, 5:00 PM", "Every month on the 1st, 22nd and 13th, 12:30 AM"]);

// the schedule needs its password
for (const headers of [{}, { authorization: "Bearer wrong" }]) assert.equal((await call("GET", "/api/cron/alerts", undefined, headers)).status, 401);
const { CRON_SECRET } = env; delete env.CRON_SECRET;
assert.equal((await call("GET", "/api/cron/alerts", undefined, { authorization: "Bearer undefined" })).status, 401);
env.CRON_SECRET = CRON_SECRET;

// the monthly reminder: Manila time, once a month, only for retainers without the month
assert.deepEqual(teamClock(new Date("2026-12-28T16:30:00Z")), { today: "2026-12-29", time: "00:30" });
const retainer = { id: "ret", name: "Care", client: "Acme", retainer: true, status: "active", months: [] };
const has = { ...retainer, id: "has", months: [{ month: "2027-01" }] };
const at = async (now, setting = {}) => { const a = readAlerts(data.projects); a.month = { on: true, text: "", time: "09:00", days: 3, ...setting }; await alertMonth(env, a, [retainer, has], site, new Date(now)); return take(); };
data.projects.find((x) => x.type === "alerts").tasks.push({ id: "dec", about: "month:2026-12", after: "" });
assert.deepEqual(await at("2026-12-28T02:00:00Z"), []); // the day before
assert.deepEqual(await at("2026-12-29T00:59:00Z"), []); // 8:59 AM
assert.deepEqual(await at("2026-12-29T01:00:00Z", { on: false }), []);
assert.deepEqual(await at("2026-12-29T01:00:00Z"), ["*January 2027 starts in 3 days.* Retainers that don't have it yet:\n• <https://home.test/dashboard/projects/ret|Acme - Care>\nAdd the month from the <https://home.test/dashboard|dashboard>."]);
assert.deepEqual(await at("2026-12-30T01:00:00Z"), []);
// 5 days before February is Wednesday the 27th, at 2:30 PM
assert.deepEqual(await at("2027-01-27T06:00:00Z", { days: 5, time: "14:30" }), []);
assert.equal((await at("2027-01-27T06:30:00Z", { days: 5, time: "14:30" })).length, 1);
assert.match(monthMessage({ text: "{starts}" }, [], "2027-01", "2026-12-31", site), /tomorrow/);
assert.match(monthMessage({ text: "{starts}" }, [], "2027-01", "2027-01-01", site), /has started/);

// a test sends what is on the screen
await call("POST", "/api/alerts/test", { kind: "finished", text: "Yay {project}" });
assert.deepEqual(take(), ["Test from Overseer, with example names:\nYay New website"]);
assert.equal((await call("POST", "/api/alerts/test", { kind: "constructor", text: "" })).status, 400);
await call("PUT", "/api/alerts", { webhook: "" });
assert.equal((await call("POST", "/api/alerts/test", { kind: "month" })).status, 409);

assert.deepEqual(chatParts(fill("*Hi* {link}", ALERTS.finished.placeholders)), [{ text: "Hi", bold: true }, { text: " " }, { text: "Example Client - New website", link: true }]);

// @all tags everyone, but only when it was typed in the message
assert.equal(fill("@all: {project}, @ALL! {client}", { project: "@all", client: "{link}" }), "<users/all>: @all, <users/all>! {link}");
for (const not of ["me@all.com", "@allison", "@all-hands", "@@all", "all"]) assert.deepEqual([tagsAll(not), fill(not, {})], [false, not]);
assert.deepEqual(chatParts(fill("Hi @all", {})), [{ text: "Hi " }, { text: "@all", tag: true }]);
data.projects.push({ id: "shout", name: "@all <users/all>", client: "Bo", status: "active", tasks: [task("v1", true)] });
await call("PUT", "/api/alerts", { webhook: HOOK, finished: { ...allDay, text: "@all {project}" } });
await call("PUT", "/api/alerts", { finished: { ...allDay, text: "@all {project}" } });
data.projects.find((x) => x.id === "shout").tasks.push(task("v2", true));
await cron();
assert.deepEqual(take(), ["<users/all> @all users/all"]);
console.log("alerts: all checks passed");
