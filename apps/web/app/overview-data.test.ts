import assert from "node:assert/strict"
import { test } from "node:test"
import { type Answers, attention, daysUntil, projectsByDate, recentScans } from "./overview-data.ts"

const now = new Date(2026, 11, 30, 21, 0)
const ago = (days: number) => new Date(now.getTime() - days * 864e5).toISOString()
const project = (id: string, dueDate: string, extra = {}) => ({ id, name: id, client: "Sample", status: "active", dueDate, total: 4, done: 1, percent: 25, ...extra })
const audit = (id: string, host: string, status: string, days: number) => ({ id, host, status, total: null, failLabel: "Blocked", createdAt: ago(days), finishedAt: null, proposalId: null })
const scan = (id: string, site: string, issues: number, days: number) => ({ id, url: `https://www.${site}/`, site, finishedAt: ago(days), issues })
const why = (a: Answers) => attention(a, now).map((r) => `${r.why}: ${r.title}`)

test("days are counted by date, not by hour", () => {
  assert.equal(daysUntil("2026-12-30", now), 0)
  assert.equal(daysUntil("2026-12-31", now), 1)
  assert.equal(daysUntil("2026-12-28", now), -2)
})

test("late projects come first, and finished, paused, done or far away ones are left out", () => {
  const projects = [
    project("soon", "2027-01-06"), project("today", "2026-12-30"), project("late", "2026-12-29"), project("far", "2027-01-07"), project("none", ""),
    project("ticked", "2026-12-01", { done: 4 }), project("paused", "2026-12-01", { status: "on hold" }), project("done", "2026-12-01", { status: "done" }),
  ]
  assert.deepEqual(why({ dashboard: { projects, workload: [] } }), ["1 day late: late", "Due today: today", "Due in 7 days: soon"])
  assert.equal(projectsByDate({ projects, workload: [] }).at(-1)?.id, "none")
})

test("only the latest scan of a site counts, and old ones don't", () => {
  assert.deepEqual(
    why({
      seekr: { scans: [scan("1", "a.example", 3, 2), scan("2", "a.example", 0, 1), scan("3", "b.example", 1, 1), scan("4", "c.example", 5, 20)] },
      supertool: {
        audits: [audit("1", "x.example", "failed", 2), audit("2", "x.example", "done", 1), audit("3", "y.example", "failed", 1), audit("4", "z.example", "failed", 20)],
        proposals: [{ id: "p", title: "Draft", readyAt: null, updatedAt: ago(40) }, { id: "q", title: "Ready", readyAt: ago(1), updatedAt: ago(1) }],
      },
    }),
    ["Scan failed: y.example", "Draft proposal: Draft", "1 issue: b.example"],
  )
})

test("recent scans mix both tools, newest first, and work when a tool is missing", () => {
  const seekr = { scans: [scan("1", "a.example", 3, 2)] }
  assert.deepEqual(recentScans({ seekr, supertool: { audits: [audit("2", "x.example", "queued", 1)], proposals: [] } }).map((s) => s.result), ["Waiting", "3 issues"])
  assert.equal(recentScans({ seekr }).length, 1)
  assert.deepEqual(attention({}, now), [])
})
