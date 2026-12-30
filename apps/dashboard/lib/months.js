// Rules for monthly retainers, used by the server and the screens. A month is written "2027-01".
//
// A retainer repeats lists from Settings (project.monthly). Adding a month copies their tasks onto the
// project, marked with that month, so editing a list later only changes the months added after it.

import { listName } from "./entry.js";

const NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY = 864e5;
const text = (v, max) => String(v ?? "").trim().slice(0, max);
const low = (v) => String(v ?? "").trim().toLowerCase();

export const isMonth = (v) => /^20\d\d-(0[1-9]|1[0-2])$/.test(String(v));
/** "January 2027" */
export const monthLabel = (month) => `${NAMES[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
/** "Jan 2027", for Trello titles. */
export const monthShort = (month) => `${NAMES[Number(month.slice(5, 7)) - 1].slice(0, 3)} ${month.slice(0, 4)}`;
/** "2027-01 January", which sorts by date in Drive. */
export const monthFolder = (month) => `${month} ${NAMES[Number(month.slice(5)) - 1]}`;

export function addMonths(month, n) {
  const at = Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1 + n;
  return `${Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, "0")}`;
}

/** A date as "2026-12-30" in the person's own time zone. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const utc = (day) => Date.parse(`${day}T00:00:00Z`);

/** The day the reminder starts: 3 days before the month, or the Friday before when that is a weekend. */
export function reminderDay(month, days = 3) {
  let at = utc(`${month}-01`) - days * DAY;
  const weekday = new Date(at).getUTCDay();
  if (weekday === 6) at -= DAY;
  if (weekday === 0) at -= 2 * DAY;
  return new Date(at).toISOString().slice(0, 10);
}

/** The month to get ready: the next one once its reminder starts, else the one we are in. */
export function dueMonth(today, days) {
  const next = addMonths(today.slice(0, 7), 1);
  return today >= reminderDay(next, days) ? next : today.slice(0, 7);
}

/** Whole days until the 1st. 0 or less means the month has started. */
export const daysToMonth = (month, today) => Math.round((utc(`${month}-01`) - utc(today)) / DAY);

/** Active retainers that run in this month and don't have it yet. */
export function retainersWithout(projects, month) {
  return projects.filter((p) => p.retainer && p.status === "active" && !p.months.some((m) => m.month === month)
    && (!p.startDate || p.startDate.slice(0, 7) <= month) && (!p.dueDate || p.dueDate.slice(0, 7) >= month));
}

/** The lists a retainer repeats: [{ name, type, owner }]. */
export function cleanMonthly(list) {
  const out = [];
  for (const x of Array.isArray(list) ? list.slice(0, 40) : []) {
    const name = listName(text(x?.name, 40));
    if (name && !out.some((y) => low(y.name) === low(name))) out.push({ name, type: text(x.type, 40), owner: text(x.owner, 80) });
  }
  return out;
}

/** The months a project has, newest first. `turn` goes up when a removed month is added again. */
export function cleanMonths(list) {
  return (Array.isArray(list) ? list : [])
    .filter((m) => isMonth(m?.month))
    .map((m) => ({ month: m.month, turn: Number(m.turn) || 0, removed: Boolean(m.removed), folderUrl: text(m.folderUrl, 500), tabId: text(m.tabId, 100), tabDocId: text(m.tabDocId, 200) }))
    .sort((a, b) => b.month.localeCompare(a.month));
}

/** The picked lists as they are in Settings now: `steps` per list, and the names Settings no longer has. */
export function monthlySteps(monthly, lists) {
  const found = [], gone = [];
  for (const pick of monthly) {
    const list = lists.find((l) => low(l.name) === low(pick.name));
    const type = list?.types?.length ? list.types.find((t) => low(t.name) === low(pick.type)) || (pick.type ? null : list.types[0]) : null;
    if (!list || (list.types?.length && !type)) { gone.push(pick.type ? `${pick.name}: ${pick.type}` : pick.name); continue; }
    found.push({ name: list.name, steps: type ? type.tasks : list.tasks });
  }
  return { found, gone };
}

/** Why a month can't be added yet, or "". */
export function monthlyProblem(monthly, lists) {
  if (!monthly.length) return "No repeating lists picked yet";
  const { found, gone } = monthlySteps(monthly, lists);
  if (gone.length) return `${gone.join(", ")} ${gone.length > 1 ? "aren't" : "isn't"} in Settings anymore`;
  return found.some((x) => x.steps.length) ? "" : "The repeating lists have no items";
}

/**
 * A new month's tasks. Their ids follow from the month and the place in the list, so if two people
 * add the same month at the same time, both make the same tasks and only one set is shown.
 */
export function monthTasks({ month, turn }, found) {
  return found.flatMap((l) => l.steps.map((name) => ({ category: l.name, name })))
    .map((t, i) => ({ id: `m-${month}-${turn}-${i}`, ...t, month, done: false, trelloCardId: "", trelloUrl: "" }));
}
