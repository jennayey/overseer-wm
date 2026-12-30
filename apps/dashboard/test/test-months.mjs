// The rules for monthly retainers: which month is due, who needs it, and what it copies.
// The API and the Apps Script side are in test-brief.mjs. Usage: node test/test-months.mjs
import assert from "node:assert/strict";
import { missingItems, retainersLosing } from "@overseer/dashboard-kit/checklists.js";
import { addMonths, daysToMonth, dueMonth, monthFolder, monthLabel, monthlyProblem, monthlySteps, reminderDay, retainersWithout } from "../lib/months.js";
import { _internal } from "../lib/core.js";

assert.deepEqual([addMonths("2026-12", 1), addMonths("2027-01", -1), addMonths("2026-11", 14)], ["2027-01", "2026-12", "2028-01"]);
assert.deepEqual([monthLabel("2027-01"), monthFolder("2027-01")], ["January 2027", "2027-01 January"]);

// 3 days before, or the Friday before when that is a weekend
assert.equal(reminderDay("2027-01"), "2026-12-29"); // Tuesday
assert.equal(reminderDay("2027-02"), "2027-01-29"); // Friday
assert.equal(reminderDay("2027-06"), "2027-05-28"); // Saturday becomes Friday
assert.equal(reminderDay("2027-09"), "2027-08-27"); // Sunday becomes Friday
assert.deepEqual(["2026-12-28", "2026-12-29", "2026-12-31", "2027-01-01", "2027-01-28", "2027-01-29"].map((day) => dueMonth(day)), ["2026-12", "2027-01", "2027-01", "2027-01", "2027-01", "2027-02"]);
assert.deepEqual([reminderDay("2027-01", 5), dueMonth("2026-12-25", 5)], ["2026-12-25", "2027-01"]); // Sunday the 27th becomes Friday
assert.deepEqual([daysToMonth("2027-01", "2026-12-30"), daysToMonth("2027-01", "2027-01-05")], [2, -4]);

const make = (x) => _internal.normalizeProject({ id: "p", name: "P", retainer: true, status: "active", ...x });
const due = (x) => retainersWithout([make(x)], "2027-01").length;
assert.equal(due({}), 1);
assert.equal(due({ retainer: false }), 0);
for (const status of ["on hold", "done", "prospect"]) assert.equal(due({ status }), 0);
assert.equal(due({ months: [{ month: "2027-01" }] }), 0);
assert.equal(due({ startDate: "2027-02-01" }), 0); assert.equal(due({ startDate: "2027-01-20" }), 1);
assert.equal(due({ dueDate: "2026-12-31" }), 0); assert.equal(due({ dueDate: "2027-01-10" }), 1);

const lists = [{ name: "General", tasks: ["Kickoff"] }, { name: "SEO", tasks: ["Report"] }, { name: "Design", tasks: ["a"], types: [{ name: "Website", tasks: ["a"] }, { name: "Ads", tasks: ["b", "c"] }] }];
assert.deepEqual(monthlySteps([{ name: "Design", type: "Ads" }, { name: "Design", type: "" }], lists).found.map((x) => x.steps), [["b", "c"], ["a"]]);
assert.match(monthlyProblem([], lists), /No repeating lists/);
assert.match(monthlyProblem([{ name: "Gone", type: "" }], lists), /Gone isn't in Settings/);
assert.match(monthlyProblem([{ name: "Design", type: "Print" }], lists), /Design: Print isn't/);
assert.equal(monthlyProblem([{ name: "SEO", type: "" }], lists), "");

// a new Settings item reaches the project's own list, and never the months or a list that only repeats
const added = [{ list: "SEO", type: "", steps: ["Report", "New"] }];
const month = { id: "m1", category: "SEO", name: "Report", month: "2027-01" };
assert.deepEqual(missingItems([make({ monthly: [{ name: "SEO" }], tasks: [month] })], lists, added), []);
assert.deepEqual(missingItems([make({ categories: [{ name: "SEO" }], monthly: [{ name: "SEO" }], tasks: [month] })], lists, added)[0].items, [{ category: "SEO", names: ["Report", "New"] }]);
assert.equal(retainersLosing([make({ monthly: [{ name: "SEO" }] })], { removed: [], renamed: [{ from: "SEO", to: "SEO monthly" }] }).length, 1);
assert.equal(retainersLosing([make({ monthly: [{ name: "SEO" }] })], { removed: ["GHL"], renamed: [] }).length, 0);

// workload counts a month's open tasks for the list's owner
const view = _internal.buildView([make({ monthly: [{ name: "SEO", owner: "Ana" }], categories: [{ name: "SEO", owner: "Ben" }, { name: "GHL", owner: "Cy" }], months: [{ month: "2027-01" }],
  tasks: [month, { ...month, id: "m2", done: true }, { id: "t1", category: "SEO", name: "Audit" }] })], null, []);
assert.deepEqual(Object.fromEntries(view.workload.map((w) => [w.name, w.openTasks])), { Ana: 1, Ben: 1, Cy: 0 });
assert.deepEqual(view.projects[0].categories.map((c) => [c.name, c.total]), [["SEO", 1], ["GHL", 0]]);
assert.equal(_internal.cardTitle({ client: "Acme", name: "Care plan" }, month), "Acme - Care plan - SEO | Jan 2027 - Report");

console.log("months: all checks passed");
