import "server-only"
import { db } from "@overseer/db"
import { assertPublicUrl, normalizeInputUrl } from "@overseer/browser/url-guard"
import { cleanChecklist, type ChecklistItem, DEFAULT_CHECKLIST, type Industry, mergeChecklist } from "@overseer/supertool-kit/checklist.ts"
import type { AuditData, AuditStatus, ChecklistData, PageSpeedData, Scores } from "../audit/types.ts"
import { cleanCase } from "../proposals/cases.ts"
import { cleanSavedProposal, newProposalData } from "@overseer/supertool-kit/proposals/defaults.ts"
import { proposalTitle } from "@overseer/supertool-kit/proposals/render.ts"
import { cleanTheme } from "@overseer/supertool-kit/proposals/theme.ts"
import type { SupertoolSettingsData } from "@overseer/supertool-kit/settings.tsx"
import type { CaseStudy, Partner, ProposalData, ProposalType } from "@overseer/supertool-kit/proposals/types.ts"
import { HttpError, newId } from "./http.ts"

/** Everything Supertool keeps in the database. */

type Json = Parameters<Awaited<ReturnType<typeof db>>["json"]>[0]
const asJson = (v: unknown) => v as Json

export interface AuditRow {
  id: string
  url: string
  host: string
  status: AuditStatus
  listId: string | null
  partnerId: string | null
  industryId: string | null
  total: number | null
  mobileSpeed: number | null
  failLabel: string | null
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
  proposalId: string | null
  proposalReady: boolean
}

export interface Audit extends AuditRow {
  scores: Scores | null
  audit: AuditData | null
  checklist: ChecklistData | null
  speed: PageSpeedData | null
  failDetail: string | null
  notes: string
}

export interface ListRow {
  id: string
  name: string
  count: number
}

const AUDIT_COLUMNS = `a.id, a.url, a.host, a.status, a.list_id as "listId", a.partner_id as "partnerId", a.industry_id as "industryId",
  a.total_score as "total", (a.pagespeed_data #>> '{mobile,scores,performance}')::int as "mobileSpeed", a.fail_label as "failLabel",
  a.created_at as "createdAt", a.started_at as "startedAt", a.finished_at as "finishedAt",
  p.id as "proposalId", (p.ready_at is not null) as "proposalReady"`

/** Dates leave the database as Date objects; the screens want text. */
function dates<T extends object>(row: T): T {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v])) as T
}

export async function listAudits(): Promise<AuditRow[]> {
  const sql = await db()
  const rows = await sql<AuditRow[]>`
    select ${sql.unsafe(AUDIT_COLUMNS)} from supertool.audits a
    left join supertool.proposals p on p.audit_id = a.id and p.type = 'audit'
    order by a.created_at desc, a.id limit 5000`
  return rows.map(dates)
}

export async function listLists(): Promise<ListRow[]> {
  const sql = await db()
  return [...(await sql<ListRow[]>`
    select l.id, l.name, count(a.id)::int as count from supertool.lists l
    left join supertool.audits a on a.list_id = l.id group by l.id order by l.created_at desc`)]
}

export async function getAudit(id: string): Promise<Audit | null> {
  const sql = await db()
  const rows = await sql<Audit[]>`
    select ${sql.unsafe(AUDIT_COLUMNS)}, a.scores, a.audit_data as audit, a.checklist_data as checklist, a.pagespeed_data as speed, a.fail_detail as "failDetail", a.notes
    from supertool.audits a left join supertool.proposals p on p.audit_id = a.id and p.type = 'audit' where a.id = ${id}`
  return rows[0] ? dates(rows[0]) : null
}

export async function needAudit(id: string): Promise<Audit> {
  const audit = await getAudit(id)
  if (!audit) throw new HttpError(404, "This audit does not exist. It may have been deleted.")
  return audit
}

export async function createAudits(input: { urls: string[]; listId: string | null; listName: string; partnerId: string | null; industryId: string | null }): Promise<string[]> {
  const urls: URL[] = []
  const seen = new Set<string>()
  for (const raw of input.urls.slice(0, 500)) {
    try {
      const url = normalizeInputUrl(raw)
      assertPublicUrl(url)
      if (!seen.has(url.href)) urls.push(url)
      seen.add(url.href)
    } catch {
      throw new HttpError(400, `"${raw.slice(0, 100)}" is not a website address that can be scanned.`)
    }
  }
  if (!urls.length) throw new HttpError(400, "Add at least one website address.")
  const sql = await db()
  return sql.begin(async (tx) => {
    let listId = input.listId
    if (!listId && input.listName) {
      listId = newId()
      await tx`insert into supertool.lists (id, name) values (${listId}, ${input.listName})`
    }
    const rows = urls.map((u) => ({ id: newId(), list_id: listId, url: u.href, host: u.hostname, partner_id: input.partnerId, industry_id: input.industryId }))
    await tx`insert into supertool.audits ${tx(rows)}`
    return rows.map((r) => r.id)
  })
}

export async function deleteAudits(ids: string[]): Promise<number> {
  const sql = await db()
  return (await sql`delete from supertool.audits where id = any(${ids})`).count
}

/** Puts audits back in line. The last results stay visible until the new scan finishes. */
export async function requeueAudits(ids: string[]): Promise<number> {
  const sql = await db()
  return (await sql`update supertool.audits set status = 'queued', started_at = null, updated_at = now() where id = any(${ids})`).count
}

export async function patchAudit(id: string, patch: { notes?: string; partnerId?: string | null; industryId?: string | null; listId?: string | null }) {
  const values: Record<string, unknown> = {}
  if (patch.notes !== undefined) values.notes = patch.notes
  if (patch.partnerId !== undefined) values.partner_id = patch.partnerId
  if (patch.industryId !== undefined) values.industry_id = patch.industryId
  if (patch.listId !== undefined) values.list_id = patch.listId
  if (!Object.keys(values).length) return
  const sql = await db()
  const r = await sql`update supertool.audits set ${sql(values as Record<string, string>)}, updated_at = now() where id = ${id}`
  if (!r.count) throw new HttpError(404, "This audit does not exist. It may have been deleted.")
}

export async function startAudit(id: string) {
  const sql = await db()
  await sql`update supertool.audits set status = 'running', started_at = now(), updated_at = now() where id = ${id}`
}

export async function finishAudit(id: string, r: { audit: AuditData; checklist: ChecklistData; speed: PageSpeedData | null; scores: Scores }) {
  const sql = await db()
  await sql`update supertool.audits set status = 'done', total_score = ${r.scores.total}, scores = ${sql.json(asJson(r.scores))},
    audit_data = ${sql.json(asJson(r.audit))}, checklist_data = ${sql.json(asJson(r.checklist))}, pagespeed_data = ${r.speed ? sql.json(asJson(r.speed)) : null},
    fail_label = null, fail_detail = null, finished_at = now(), updated_at = now() where id = ${id}`
}

export async function failAudit(id: string, label: string, detail: string) {
  const sql = await db()
  await sql`update supertool.audits set status = 'failed', fail_label = ${label}, fail_detail = ${detail}, finished_at = now(), updated_at = now() where id = ${id}`
}

export async function deleteList(id: string) {
  const sql = await db()
  await sql`delete from supertool.lists where id = ${id}`
}

// Settings: checklist, industries, paid ads defaults

async function readConfig(key: string): Promise<unknown> {
  const sql = await db()
  return (await sql<{ value: unknown }[]>`select value from supertool.config where key = ${key}`)[0]?.value
}

export async function writeConfig(key: string, value: unknown) {
  const sql = await db()
  await sql`insert into supertool.config (key, value) values (${key}, ${sql.json(asJson(value))})
    on conflict (key) do update set value = excluded.value, updated_at = now()`
}

export async function getChecklist(): Promise<ChecklistItem[]> {
  const saved = await readConfig("checklist")
  return saved ? cleanChecklist(saved) : DEFAULT_CHECKLIST
}

export async function listIndustries(): Promise<Industry[]> {
  const sql = await db()
  const rows = await sql<Industry[]>`select id, name, context, items from supertool.industries order by name`
  return rows.map((r) => ({ ...r, items: cleanChecklist(r.items) }))
}

export async function getIndustry(id: string | null): Promise<Industry | null> {
  return id ? ((await listIndustries()).find((i) => i.id === id) ?? null) : null
}

export async function checklistFor(industryId: string | null) {
  const [base, industry] = await Promise.all([getChecklist(), getIndustry(industryId)])
  return { items: mergeChecklist(base, industry?.items ?? []), context: industry?.context ?? "" }
}

export async function saveIndustry(id: string | null, input: { name: string; context: string; items: ChecklistItem[] }): Promise<string> {
  if (!input.name) throw new HttpError(400, "Give the industry a name.")
  const sql = await db()
  const key = id ?? newId()
  await sql`insert into supertool.industries (id, name, context, items) values (${key}, ${input.name}, ${input.context}, ${sql.json(asJson(input.items))})
    on conflict (id) do update set name = excluded.name, context = excluded.context, items = excluded.items, updated_at = now()`
  return key
}

export async function deleteRow(table: "industries" | "partners" | "cases" | "proposals", id: string) {
  const sql = await db()
  const r = await sql`delete from ${sql(`supertool.${table}`)} where id = ${id}`
  if (!r.count) throw new HttpError(404, "It was already deleted.")
}

// Partners

export async function listPartners(): Promise<Partner[]> {
  const sql = await db()
  const rows = await sql<Partner[]>`select id, name, logo_image_id as "logoImageId", theme from supertool.partners order by name`
  return rows.map((p) => ({ ...p, theme: cleanTheme(p.theme) }))
}

export async function savePartner(id: string | null, input: { name: string; logoImageId: string | null; theme: unknown }): Promise<string> {
  if (!input.name) throw new HttpError(400, "Give the partner a name.")
  const sql = await db()
  const key = id ?? newId()
  await sql`insert into supertool.partners (id, name, logo_image_id, theme) values (${key}, ${input.name}, ${input.logoImageId}, ${sql.json(asJson(cleanTheme(input.theme)))})
    on conflict (id) do update set name = excluded.name, logo_image_id = excluded.logo_image_id, theme = excluded.theme, updated_at = now()`
  return key
}

// Case studies

export async function listCases(): Promise<CaseStudy[]> {
  const sql = await db()
  const rows = await sql<{ id: string; data: unknown }[]>`select id, data from supertool.cases order by created_at, id`
  return rows.map((r) => ({ ...cleanCase(r.data), id: r.id }))
}

export async function saveCase(id: string | null, input: unknown): Promise<string> {
  const data = cleanCase(input)
  if (!data.name) throw new HttpError(400, "Give the case study a name.")
  const sql = await db()
  const key = id ?? newId()
  await sql`insert into supertool.cases (id, data) values (${key}, ${sql.json(asJson(data))}) on conflict (id) do update set data = excluded.data, updated_at = now()`
  return key
}

// Images

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"]
export type ImageKind = "logo" | "case" | "mockup"

export async function saveImage(kind: ImageKind, mime: string, data: Buffer): Promise<string> {
  const sql = await db()
  const id = newId()
  await sql`insert into supertool.images (id, kind, mime, bytes, data) values (${id}, ${kind}, ${mime}, ${data.length}, ${data})`
  return id
}

export async function getImage(id: string): Promise<{ mime: string; data: Buffer } | null> {
  const sql = await db()
  return (await sql<{ mime: string; data: Buffer }[]>`select mime, data from supertool.images where id = ${id}`)[0] ?? null
}

// Proposals

export interface ProposalRow {
  id: string
  type: ProposalType
  auditId: string | null
  title: string
  readyAt: string | null
  updatedAt: string
}
export interface Proposal extends ProposalRow {
  data: ProposalData
}

export async function listProposals(): Promise<ProposalRow[]> {
  const sql = await db()
  const rows = await sql<ProposalRow[]>`select id, type, audit_id as "auditId", title, ready_at as "readyAt", updated_at as "updatedAt" from supertool.proposals order by updated_at desc limit 2000`
  return rows.map(dates)
}

export async function getProposal(id: string): Promise<Proposal> {
  const sql = await db()
  const rows = await sql<Proposal[]>`select id, type, audit_id as "auditId", title, ready_at as "readyAt", updated_at as "updatedAt", data from supertool.proposals where id = ${id}`
  if (!rows[0]) throw new HttpError(404, "This proposal does not exist. It may have been deleted.")
  return { ...dates(rows[0]), data: cleanSavedProposal(rows[0].data) }
}

/** Opens the audit's proposal if it has one; an audit has one proposal. */
export async function createProposal(type: ProposalType, auditId: string | null): Promise<{ id: string; isNew: boolean }> {
  const audit = type === "audit" ? await needAudit(auditId ?? "") : null
  if (audit?.proposalId) return { id: audit.proposalId, isNew: false }
  if (audit && !audit.audit) throw new HttpError(400, "Scan this website first. The proposal is written from its audit.")
  const adsDefaults = type === "ads" ? ((await readConfig("ads_defaults")) as Record<string, string> | undefined) : undefined
  const data = newProposalData(type, { site: audit && proposalSite(audit), partnerId: audit?.partnerId, cases: type === "audit" ? await listCases() : [], adsDefaults })
  const sql = await db()
  const id = newId()
  const rows = await sql<{ id: string }[]>`insert into supertool.proposals (id, type, audit_id, title, data) values (${id}, ${type}, ${audit?.id ?? null}, ${proposalTitle(type, data)}, ${sql.json(asJson(data))})
    on conflict (audit_id) where type = 'audit' do update set audit_id = excluded.audit_id returning id`
  return { id: rows[0].id, isNew: rows[0].id === id }
}

export async function saveProposal(id: string, data: ProposalData) {
  const sql = await db()
  const rows = await sql<{ type: ProposalType }[]>`select type from supertool.proposals where id = ${id}`
  if (!rows[0]) throw new HttpError(404, "This proposal does not exist. It may have been deleted.")
  await sql`update supertool.proposals set data = ${sql.json(asJson(data))}, title = ${proposalTitle(rows[0].type, data)}, updated_at = now() where id = ${id}`
}

export async function setProposalReady(id: string, ready: boolean) {
  const sql = await db()
  await sql`update supertool.proposals set ready_at = ${ready ? new Date() : null} where id = ${id}`
}

export function proposalSite(a: Audit) {
  return { url: a.url, industry_id: a.industryId, audit_data: a.audit as never, checklist_data: a.checklist, pagespeed_data: a.speed }
}

/** All that is needed to draw a proposal. */
export async function proposalContext(p: Proposal) {
  const [audit, partners] = await Promise.all([p.auditId ? getAudit(p.auditId) : null, listPartners()])
  return { site: audit ? proposalSite(audit) : null, partner: partners.find((x) => x.id === p.data.partnerId) ?? null, partners, audit }
}

/** Everything the settings screens show. */
export async function getSettings(): Promise<SupertoolSettingsData> {
  const [checklist, industries, partners, cases] = await Promise.all([getChecklist(), listIndustries(), listPartners(), listCases()])
  return { checklist, industries: [...industries], partners: [...partners], cases: [...cases] }
}
