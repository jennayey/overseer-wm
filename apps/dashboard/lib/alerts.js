// One-way alerts to a Google Chat space, through the space's incoming webhook.
// https://developers.google.com/workspace/chat/quickstart/webhooks
//
// The webhook link is a secret: anyone who has it can post in the space. It is kept in the private data
// file in Drive, never logged, and never sent to the browser. It sits in its own record, next to the
// projects: { id: "chat-alerts", type: "alerts", webhook, month, finished, messages, tasks }.
//
// `tasks` is the log of what was sent. Alerts are checked by a schedule and by every open dashboard, so two
// checks can find the same news at once. The Apps Script adds to `tasks` one call at a time and hands back
// the whole list, so whoever is first in the list sends the message and the other one stays quiet.

import { ALERTS, DEFAULT_FINISHED, DEFAULT_MONTH, MAX_DAYS, MAX_MESSAGES, MAX_NAME, TIMES, WEEKDAYS, fill, textProblem } from "@overseer/dashboard-kit/alert-text.js";
import { driveCall } from "@overseer/drive";
import { daysToMonth, dueMonth, monthLabel, retainersWithout } from "./months.js";

export const ALERTS_ID = "chat-alerts";
/** The team's clock. Every time and day of an alert is on it. */
const TIME_ZONE = "Asia/Manila";

class AlertError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** The record from the data file, with defaults for what was never saved. */
export function readAlerts(records) {
  const r = records.find((x) => x?.type === "alerts" && x.id === ALERTS_ID);
  return {
    saved: Boolean(r),
    webhook: String(r?.webhook || ""),
    month: { ...DEFAULT_MONTH, ...r?.month },
    finished: { ...DEFAULT_FINISHED, ...r?.finished },
    messages: Array.isArray(r?.messages) ? r.messages : [],
    log: Array.isArray(r?.tasks) ? r.tasks : [],
  };
}

/** What the browser may know. `scheduled` is false until the schedule has its password. */
export const alertsView = ({ webhook, month, finished, messages }, env) => ({
  connected: Boolean(webhook), hint: webhook ? webhook.slice(-4) : null, scheduled: Boolean(env.CRON_SECRET), month, finished, messages: messages.map(({ from: _, ...m }) => m),
});

// ---------- saving ----------

function need(ok, message) {
  if (!ok) throw new AlertError(400, message);
}

function cleanText(kind, value) {
  const text = String(value ?? "").trim();
  const problem = textProblem(kind, text);
  need(!problem, problem);
  return text === ALERTS[kind].text ? "" : text;
}

function cleanTime(time) {
  need(TIMES.includes(time), "Pick a time from the list.");
  return time;
}

/** Whole numbers from min to max, sorted, each once. */
function cleanDays(list, min, max, message) {
  const days = [...new Set(Array.isArray(list) ? list : [])].filter((n) => Number.isInteger(n) && n >= min && n <= max).sort((a, b) => a - b);
  need(days.length, message);
  return days;
}

function cleanMonthAlert({ on, time, days, text }) {
  need(Number.isInteger(days) && days >= 1 && days <= MAX_DAYS, `Pick 1 to ${MAX_DAYS} days.`);
  return { on: on !== false, time: cleanTime(time), days, text: cleanText("month", text) };
}

function cleanFinishedAlert({ on, weekdays, start, end, text }) {
  need(cleanTime(start) < cleanTime(end), "Work hours have to end after they start.");
  return { on: on !== false, weekdays: cleanDays(weekdays, 0, 6, "Pick at least one work day."), start, end, text: cleanText("finished", text) };
}

// `from` is when it was last saved. A time that had passed by then waits for its next day.
function cleanMessage(m, now) {
  const name = String(m.name ?? "").trim().slice(0, MAX_NAME);
  need(name, "Give the message a name.");
  const text = cleanText("message", m.text);
  need(text, "Type the message first.");
  const { today, time } = teamClock(now);
  return {
    id: m.id || newId(), name, on: m.on !== false, text, time: cleanTime(m.time), from: `${today} ${time}`,
    ...(m.repeat === "month" ? { repeat: "month", dates: cleanDays(m.dates, 1, 31, "Pick at least one date.") } : { repeat: "week", weekdays: cleanDays(m.weekdays, 0, 6, "Pick at least one day.") }),
  };
}

/** The fields to save for what the settings screen sent: a link, one alert, or a message to delete. */
export function cleanAlerts(alerts, body, now) {
  if ("webhook" in body) return { webhook: cleanWebhook(body.webhook) };
  if (body.month) return { month: cleanMonthAlert(body.month) };
  if (body.finished) return { finished: cleanFinishedAlert(body.finished) };
  if (body.message) {
    const message = cleanMessage(body.message, now);
    const known = alerts.messages.some((m) => m.id === message.id);
    if (body.message.id && !known) throw new AlertError(404, "That message was deleted. Refresh the page.");
    need(known || alerts.messages.length < MAX_MESSAGES, `You can have up to ${MAX_MESSAGES} messages. Delete one first.`);
    return { messages: known ? alerts.messages.map((m) => (m.id === message.id ? message : m)) : [...alerts.messages, message] };
  }
  need(body.remove, "Nothing to save.");
  return { messages: alerts.messages.filter((m) => m.id !== body.remove) };
}

/** Only a real Google Chat webhook is accepted, and only the parts it needs are kept. */
export function cleanWebhook(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const wrong = () => new AlertError(400, "That isn't a Google Chat webhook link. It starts with https://chat.googleapis.com/v1/spaces/ and you copy it from the space's Apps & integrations.");
  let url;
  try { url = new URL(text); } catch { throw wrong(); }
  const space = url.pathname.match(/^\/v1\/spaces\/([A-Za-z0-9_-]+)\/messages$/)?.[1];
  const key = url.searchParams.get("key"), token = url.searchParams.get("token");
  if (url.origin !== "https://chat.googleapis.com" || url.username || url.password || !space || !key || !token) throw wrong();
  return `https://chat.googleapis.com/v1/spaces/${space}/messages?${new URLSearchParams({ key, token })}`;
}

// ---------- the messages ----------

// Names can hold anything, so the characters Chat reads as links, mentions or bold are taken out.
const plain = (s) => String(s ?? "").replace(/[<>|*_~`]/g, " ").replace(/\s+/g, " ").trim();
const projectLink = (p, site) => `<${site}/dashboard/projects/${p.id}|${plain(p.client ? `${p.client} - ${p.name}` : p.name)}>`;

const textOf = (kind, setting) => setting.text || ALERTS[kind].text;

/** One message, also when several projects finished at once, because Chat takes one message a second. */
export const finishedMessage = (setting, projects, site) =>
  projects.map((p) => fill(textOf("finished", setting), { client: plain(p.client), project: plain(p.name), tasks: String(p.total), link: projectLink(p, site) })).join("\n\n");

export function monthMessage(setting, projects, month, today, site) {
  const days = daysToMonth(month, today);
  return fill(textOf("month", setting), {
    month: monthLabel(month),
    starts: days > 1 ? `starts in ${days} days` : days === 1 ? "starts tomorrow" : "has started",
    count: String(projects.length),
    list: projects.map((p) => `• ${projectLink(p, site)}`).join("\n"),
    dashboard: `<${site}/dashboard|dashboard>`,
  });
}

const dateLabel = (today) => new Date(`${today}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });
const weekdayOf = (today) => new Date(`${today}T00:00:00Z`).getUTCDay();

export const ownMessage = (message, today, site) =>
  fill(message.text, { day: WEEKDAYS[weekdayOf(today)], date: dateLabel(today), dashboard: `<${site}/dashboard|dashboard>` });

/** The message as it is on the settings screen, with example names. */
export function testMessage(kind, value) {
  need(Object.hasOwn(ALERTS, kind), "Unknown alert.");
  need(kind !== "message" || String(value ?? "").trim(), "Type the message first.");
  return `Test from Overseer, with example names:\n${fill(textOf(kind, { text: cleanText(kind, value) }), ALERTS[kind].placeholders)}`;
}

/** Posts one message. An error never includes the link. */
export async function sendChat(webhook, text) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(webhook, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(10000), headers: { "content-type": "application/json; charset=UTF-8" }, body: JSON.stringify({ text }) });
    } catch {
      throw new AlertError(502, "Couldn't reach Google Chat. Try again in a minute.");
    }
    if (res.ok) return;
    // Chat takes one message a second per space.
    if (res.status === 429 && attempt < 2) { await new Promise((r) => setTimeout(r, 1200)); continue; }
    if (res.status === 429) throw new AlertError(502, "Google Chat is getting too many messages. Try again in a minute.");
    throw new AlertError(502, `Google Chat didn't take the message (${res.status}). The webhook may have been deleted in the space. Make a new one and paste its link here.`);
  }
}

// ---------- what was sent already ----------

const newId = () => crypto.randomUUID();
const lastOn = (log, about) => log.findLast((x) => x.about === about);
const entry = (log, about, fields = {}) => ({ id: newId(), about, after: lastOn(log, about)?.id || "", at: new Date().toISOString(), ...fields });
const isFinished = (p) => p.total > 0 && p.done === p.total;
const aboutProject = (p) => `project:${p.id}`;

/** Writes the entries, and returns the ones nobody else wrote first. */
async function claim(env, entries) {
  const { project } = await driveCall(env, "addTasks", { id: ALERTS_ID, tasks: entries });
  return entries.filter((e) => project.tasks.find((x) => x.about === e.about && x.after === e.after)?.id === e.id);
}

/** Sends a message for claimed entries. If that fails they are taken back, so the next check tries again. */
async function sendClaimed(env, webhook, claimed, text) {
  try {
    await sendChat(webhook, text);
  } catch (e) {
    for (const c of claimed) await driveCall(env, "deleteTask", { id: ALERTS_ID, taskId: c.id });
    throw e;
  }
}

/**
 * Tells the space about projects that reached 100%. The log remembers how many tasks a project had, so
 * unticking and ticking again stays quiet, and finishing tasks added later is news again. While this alert
 * is off the log is still kept, so turning it on doesn't bring up old news. Outside work hours nothing is
 * logged, so the first check in work hours sends it.
 */
export async function alertFinished(env, alerts, projects, site, now) {
  const { on, weekdays, start, end } = alerts.finished;
  const { today, time } = teamClock(now);
  if (!alerts.webhook || (on && !(weekdays.includes(weekdayOf(today)) && time >= start && time < end))) return;
  const told = (p) => lastOn(alerts.log, aboutProject(p))?.total ?? 0;
  const news = projects.filter((p) => isFinished(p) && p.total > told(p));
  // Deleted tasks lower the number, or as many new ones would go unnoticed.
  const fewer = projects.filter((p) => p.total < told(p));
  if (!news.length && !fewer.length) return;
  const claimed = await claim(env, [...news, ...fewer].map((p) => entry(alerts.log, aboutProject(p), { total: p.total })));
  const mine = news.filter((p) => claimed.some((c) => c.about === aboutProject(p)));
  if (mine.length && on) await sendClaimed(env, alerts.webhook, claimed.filter((c) => mine.some((p) => c.about === aboutProject(p))), finishedMessage(alerts.finished, mine, site));
}

/** Today ("2026-12-30") and the time ("09:00") on the team's clock. */
export function teamClock(now = new Date()) {
  const at = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value]));
  return { today: `${at.year}-${at.month}-${at.day}`, time: `${at.hour}:${at.minute}` };
}

/** The monthly reminder, once a month: on its first day, for the retainers without the month then. */
export async function alertMonth(env, alerts, projects, site, now) {
  const { today, time } = teamClock(now);
  const month = dueMonth(today, alerts.month.days);
  const about = `month:${month}`;
  if (!alerts.webhook || !alerts.month.on || time < alerts.month.time || lastOn(alerts.log, about)) return;
  const claimed = await claim(env, [entry(alerts.log, about)]);
  const missing = retainersWithout(projects, month);
  if (claimed.length && missing.length) await sendClaimed(env, alerts.webhook, claimed, monthMessage(alerts.month, missing, month, today, site));
}

/** Whether one of your own messages is due today. A month without the 31st uses its last day. */
export function isDay(message, today) {
  if (message.repeat !== "month") return message.weekdays.includes(weekdayOf(today));
  const [year, month, date] = today.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return message.dates.includes(date) || (date === last && message.dates.some((d) => d > last));
}

const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const LATE = 120; // A run Vercel missed is made up for this many minutes. Later, a reminder is only confusing.

/** Sends one of your own messages when it's time. */
export async function alertMessage(env, alerts, message, site, now) {
  const { today, time } = teamClock(now);
  const late = minutes(time) - minutes(message.time);
  const about = `message:${message.id}`;
  const slot = `${today} ${message.time}`;
  if (!alerts.webhook || !message.on || !isDay(message, today) || late < 0 || late > LATE || slot <= message.from) return;
  const last = lastOn(alerts.log, about);
  if (last?.slot === slot) return;
  const claimed = await claim(env, [entry(alerts.log, about, { slot })]);
  if (!claimed.length) return;
  await sendClaimed(env, alerts.webhook, claimed, ownMessage(message, today, site));
  // Only the newest one matters, so a daily message doesn't fill the log.
  if (last) await driveCall(env, "deleteTask", { id: ALERTS_ID, taskId: last.id });
}

/** Saves the fields. Turning alerts on counts projects that are at 100% already as told. */
export async function saveAlerts(env, alerts, fields, projects) {
  const old = fields.webhook && !alerts.webhook
    ? projects.filter((p) => isFinished(p) && p.total !== lastOn(alerts.log, aboutProject(p))?.total).map((p) => entry(alerts.log, aboutProject(p), { total: p.total }))
    : [];
  if (!alerts.saved) {
    await driveCall(env, "createProject", { project: { id: ALERTS_ID, type: "alerts", webhook: "", ...fields, tasks: old } });
    return;
  }
  if (old.length) await driveCall(env, "addTasks", { id: ALERTS_ID, tasks: old });
  await driveCall(env, "updateProject", { id: ALERTS_ID, fields });
}
