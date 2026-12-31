"use client"

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { runQueue } from "@overseer/crawl/queue"
import { downloadBlob } from "@overseer/reports/export"
import { Button } from "@overseer/ui/button"
import { Checkbox } from "@overseer/ui/checkbox"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@overseer/ui/dialog"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { Select } from "@overseer/ui/select"
import { Textarea } from "@overseer/ui/textarea"
import { attempt, call, fetchFile } from "@overseer/supertool-kit/client.ts"
import { SECTION_LABELS, WEBSITE_INDUSTRIES } from "@overseer/supertool-kit/proposals/defaults.ts"
import { parseRows } from "@overseer/supertool-kit/proposals/edit.ts"
import { FORM, type FormField } from "@/lib/proposals/form"
import { AI_SECTION_LABELS, type AiSection, sectionsToWrite } from "@/lib/proposals/generate"
import { proposalTitle, renderProposal } from "@overseer/supertool-kit/proposals/render.ts"
import { CASE_TYPE_LABELS } from "@overseer/supertool-kit/proposals/render-case.ts"
import { type CaseStudy, type Fields, type Partner, PROPOSAL_TYPE_LABELS, type ProposalData, type ProposalSite } from "@overseer/supertool-kit/proposals/types.ts"
import type { Proposal } from "@/lib/server/store"
import { ImageField } from "@overseer/supertool-kit/image-field.tsx"
import { SaveProposalDialog } from "./save-proposal-dialog"
import { ProposalPreview } from "@overseer/supertool-kit/proposal-preview.tsx"

type SaveState = "saved" | "saving" | "failed"

/** Saves changes shortly after the last one, one request at a time, so an older save can't win. */
function useAutosave(id: string, data: ProposalData) {
  const [state, setState] = useState<SaveState>("saved")
  const latest = useRef(data)
  const saved = useRef(data)
  const running = useRef<Promise<void> | null>(null)

  const flush = useCallback((): Promise<void> => {
    running.current ??= (async () => {
      try {
        while (saved.current !== latest.current) {
          const sending = latest.current
          setState("saving")
          await call(`/api/proposals/${id}`, { method: "PATCH", body: { data: sending } })
          saved.current = sending
        }
        setState("saved")
      } catch (err) {
        setState("failed")
        throw err
      } finally {
        running.current = null
      }
    })()
    return running.current
  }, [id])

  useEffect(() => {
    latest.current = data
    if (data === saved.current) return
    const t = setTimeout(() => flush().catch(() => {}), 800)
    return () => clearTimeout(t)
  }, [data, flush])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (saved.current !== latest.current) {
        flush().catch(() => {})
        e.preventDefault()
      }
    }
    window.addEventListener("beforeunload", warn)
    return () => {
      window.removeEventListener("beforeunload", warn)
      if (saved.current !== latest.current) flush().catch(() => {})
    }
  }, [flush])

  return { state, flush }
}

export function ProposalBuilder({ proposal, site, partners, cases, hasAi, isNew }: { proposal: Proposal; site: ProposalSite | null; partners: Partner[]; cases: CaseStudy[]; hasAi: boolean; isNew: boolean }) {
  const { type } = proposal
  const router = useRouter()
  const [data, setData] = useState(proposal.data)
  const [ready, setReady] = useState(!!proposal.readyAt)
  const [writing, setWriting] = useState<{ done: number; total: number } | null>(null)
  const [problem, setProblem] = useState("")
  const [exporting, setExporting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [askName, setAskName] = useState(isNew && hasAi)
  const [confirm, setConfirm] = useState<"rewrite" | "delete" | null>(null)
  const { state, flush } = useAutosave(proposal.id, data)

  // The bar on top shows the saved name, so load it again once a new name is saved.
  const title = proposalTitle(type, data)
  const barTitle = useRef(title)
  useEffect(() => {
    if (state !== "saved" || barTitle.current === title) return
    barTitle.current = title
    router.refresh()
    // Only when a save ends: before that, the server still has the old name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const partner = partners.find((p) => p.id === data.partnerId) ?? null
  const { pages, defaults } = useMemo(() => renderProposal(type, data, { site, partner }), [type, data, site, partner])
  const set = (patch: Partial<ProposalData>) => setData((d) => ({ ...d, ...patch }))
  const setField = (key: string, value: unknown) => setData((d) => ({ ...d, fields: { ...d.fields, [key]: value } }))
  const onFields = useCallback((change: (f: Fields) => Fields) => setData((d) => ({ ...d, fields: change(d.fields) })), [])
  const f = data.fields
  const failed = (data.failedSections ?? []) as AiSection[]
  const nameKey = type === "website" ? "businessName" : "clientName"

  async function write(sections: AiSection[], clientName = f[nameKey]) {
    setProblem("")
    setWriting({ done: 0, total: sections.length })
    const services = SECTION_LABELS[type].filter((s) => data.sections[s.key]).map((s) => s.label)
    const errors: string[] = []
    const results = await runQueue(
      sections,
      async (section) => {
        const { fields } = await call<{ fields: Fields }>(`/api/proposals/${proposal.id}/generate`, {
          body: { section, clientName, location: f.clientLocation, industry: f.industry, profileUrl: f.profileUrl, services },
        })
        // Lay the new text over the newest version, so edits made meanwhile are kept.
        setData((d) => ({ ...d, fields: { ...d.fields, ...fields } }))
      },
      { concurrency: 2, onProgress: ({ done, total }) => setWriting({ done, total }) },
    )
    const bad = sections.filter((_, i) => !results[i].ok)
    results.forEach((r) => !r.ok && errors.push(r.error))
    setData((d) => ({ ...d, failedSections: [...(d.failedSections ?? []).filter((s) => !sections.includes(s as AiSection)), ...bad] }))
    if (bad.length) setProblem(`Not written: ${bad.map((s) => AI_SECTION_LABELS[s]).join(", ")}. ${[...new Set(errors)].join(" ")}`)
    setWriting(null)
  }
  const all = sectionsToWrite(type, data.sections, f)
  const hasText = all.some((s) => (s === "executiveSummary" ? f.execParagraphs : s === "introParagraphs" ? f.introParagraphs : false))

  async function pdf() {
    setExporting(true)
    await attempt(async () => {
      await flush()
      const file = await fetchFile(`/api/proposals/${proposal.id}/pdf`)
      downloadBlob(file.blob, file.name)
    })
    setExporting(false)
  }

  const toggleReady = async () => {
    if (await attempt(() => call(`/api/proposals/${proposal.id}`, { method: "PATCH", body: { ready: !ready } }))) setReady(!ready)
  }

  const input = (field: FormField) => (
    <div key={field.key} className="grid gap-1.5">
      <Label htmlFor={`f-${field.key}`}>{field.label}</Label>
      {field.rows ? (
        <Textarea id={`f-${field.key}`} rows={field.rows} value={f[field.key] ?? ""} placeholder={field.placeholder} onChange={(e) => setField(field.key, e.target.value)} />
      ) : (
        <Input id={`f-${field.key}`} value={f[field.key] ?? ""} placeholder={field.placeholder} onChange={(e) => setField(field.key, e.target.value)} />
      )}
      {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
    </div>
  )

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {PROPOSAL_TYPE_LABELS[type]}
            {proposal.auditId && (
              <>
                {" · "}
                <Link href={`/audits/${proposal.auditId}`} className="underline underline-offset-4">
                  See the audit
                </Link>
              </>
            )}
            {" · "}
            <span role="status" className={state === "failed" ? "text-destructive" : undefined}>
              {{ saved: "Saved", saving: "Saving", failed: "Not saved. It is tried again at the next change." }[state]}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {all.length > 0 && (
            <Button
              variant="outline"
              disabled={!!writing || !hasAi || (type === "website" && (!f.businessName || !f.industry))}
              title={!hasAi ? "Add a Gemini API key in Dashboard settings first" : type === "website" && !f.industry ? "Fill in the business name and industry first" : undefined}
              onClick={() => (hasText ? setConfirm("rewrite") : write(all))}
            >
              {writing ? `Writing ${writing.done} of ${writing.total}` : hasText ? "Write again with AI" : "Write with AI"}
            </Button>
          )}
          <Button variant="outline" onClick={toggleReady} aria-pressed={ready}>
            {ready ? "Ready ✓" : "Mark as ready"}
          </Button>
          <Button variant="outline" onClick={() => setSaving(true)} disabled={!!writing}>
            Save to Drive
          </Button>
          <Button onClick={pdf} disabled={exporting || !!writing}>
            {exporting ? "Making PDF" : "Download PDF"}
          </Button>
          <Button variant="ghost" onClick={() => setConfirm("delete")}>
            Delete
          </Button>
        </div>
      </div>

      {!hasAi && all.length > 0 && <p className="mb-4 rounded-lg border bg-card px-4 py-3 text-sm">AI writing is off because no Gemini key is saved. Add one in Dashboard settings, or type the text yourself.</p>}
      {(problem || failed.length > 0) && !writing && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm">
          <span>{problem || `Not written yet: ${failed.map((s) => AI_SECTION_LABELS[s] ?? s).join(", ")}.`}</span>
          <Button size="sm" variant="outline" disabled={!hasAi} onClick={() => write(failed)}>
            Retry these
          </Button>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="grid gap-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-2">
          {FORM[type].slice(0, 1).map((g) => (
            <Group key={g.title} title={g.title} open>
              {g.fields.map(input)}
              {type === "website" && (
                <Choice label="Industry" value={f.industry ?? ""} onChange={(v) => setField("industry", v)} options={WEBSITE_INDUSTRIES.map((i) => [i, i])} none="Pick one" />
              )}
              {type === "website" && <ImageField label="Client logo" kind="logo" value={data.clientLogoUrl} onChange={(id) => set({ clientLogoUrl: id })} />}
              {type === "audit" && <Check label="Hide the date" checked={!!data.hideDate} onChange={(v) => set({ hideDate: v })} />}
            </Group>
          ))}
          <Group title="Brand and sections" open>
            <Choice label="Partner" value={data.partnerId ?? ""} onChange={(v) => set({ partnerId: v || null })} options={partners.map((p) => [p.id, p.name])} none="Default look" />
            <div className="grid gap-2">
              {SECTION_LABELS[type].map((s) => (
                <Check key={s.key} label={s.label} checked={!!data.sections[s.key]} onChange={(v) => setData((d) => ({ ...d, sections: { ...d.sections, [s.key]: v } }))} />
              ))}
            </div>
          </Group>

          {type !== "ads" && <CasePicker data={data} cases={type === "website" ? cases.filter((c) => c.type === "website") : cases} setData={setData} />}

          {type !== "ads" && (type === "website" || data.sections.website) && (
            <Group title="Mockups">
              <Check label="Show mockup pictures" checked={!!data.showMockups} onChange={(v) => set({ showMockups: v })} />
              {data.showMockups && (
                <>
                  <ImageField label="Design preview" hint="Shown next to the before and after lists." kind="mockup" value={data.mockupUrl} onChange={(id) => set({ mockupUrl: id })} />
                  <ImageField label="Full page screenshot" hint="Gets its own page. A long picture is cut at the bottom." kind="mockup" value={data.mockupUrl2} onChange={(id) => set({ mockupUrl2: id })} />
                </>
              )}
            </Group>
          )}

          {type === "website" && data.sections.pricing && <Prices value={f.pricingItems || defaults.pricingItems} onChange={(v) => setField("pricingItems", v)} />}

          {type === "ads" && data.sections.proof && (
            <Group title="Ads Manager screenshots">
              {[1, 2, 3, 4, 5].map((i) => (
                <ImageField
                  key={i}
                  label={`Screenshot ${i}`}
                  kind="mockup"
                  value={data.screenshots?.[`shot${i}`]}
                  onChange={(id) =>
                    setData((d) => {
                      const screenshots = { ...d.screenshots }
                      if (id) screenshots[`shot${i}`] = id
                      else delete screenshots[`shot${i}`]
                      return { ...d, screenshots }
                    })
                  }
                />
              ))}
            </Group>
          )}

          {FORM[type].slice(1).map((g) =>
            g.section && !data.sections[g.section] ? null : (
              <Group key={g.title} title={g.title}>
                {g.fields.map(input)}
                {g.section === "organicCaseStudy" && (
                  <>
                    <ImageField label="Content sample 1" kind="mockup" value={data.orgCsImage1} onChange={(id) => set({ orgCsImage1: id })} />
                    <ImageField label="Content sample 2" kind="mockup" value={data.orgCsImage2} onChange={(id) => set({ orgCsImage2: id })} />
                    {[1, 2, 3].map((n) => (
                      <fieldset key={n} className="grid gap-1.5">
                        <legend className="mb-1.5 text-sm font-medium">Number {n}</legend>
                        {(["Label", "Value", "Sub"] as const).map((part) => (
                          <Input
                            key={part}
                            aria-label={`Number ${n} ${part}`}
                            placeholder={part === "Label" ? ["TOTAL IMPRESSIONS", "POST REACH", "POSTS PUBLISHED"][n - 1] : part === "Value" ? "Value. Leave empty to hide." : "Small text"}
                            value={f[`orgCsStat${n}${part}`] ?? ""}
                            onChange={(e) => setField(`orgCsStat${n}${part}`, e.target.value)}
                          />
                        ))}
                      </fieldset>
                    ))}
                  </>
                )}
              </Group>
            ),
          )}
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-sm text-muted-foreground">Click any text in the preview to change it.</p>
          <ProposalPreview pages={pages} defaults={defaults} onFields={onFields} />
        </div>
      </div>

      <SaveProposalDialog open={saving} onClose={() => setSaving(false)} proposalId={proposal.id} auditId={proposal.auditId} partner={partner?.name ?? ""} flush={flush} />
      <NameDialog
        open={askName}
        name={f[nameKey] ?? ""}
        onClose={() => setAskName(false)}
        onDone={(name) => {
          setField(nameKey, name)
          setAskName(false)
          void write(all, name)
        }}
      />
      <ConfirmDialog
        open={confirm === "rewrite"}
        onOpenChange={() => setConfirm(null)}
        title="Write everything again?"
        description="The AI text of every section that is on is replaced, including your changes to it."
        confirmLabel="Write again"
        onConfirm={async () => {
          setConfirm(null)
          void write(all)
        }}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={() => setConfirm(null)}
        title="Delete this proposal?"
        description="This cannot be undone."
        confirmLabel="Delete"
        onConfirm={async () => {
          if (await attempt(async () => (await flush().catch(() => {}), call(`/api/proposals/${proposal.id}`, { method: "DELETE" })), "Deleted.")) router.push("/proposals")
        }}
      />
    </div>
  )
}

function Group({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="rounded-lg border bg-card">
      <summary className="cursor-pointer px-3 py-2 text-sm font-medium">{title}</summary>
      <div className="grid gap-4 border-t p-3">{children}</div>
    </details>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <Label className="font-normal">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      {label}
    </Label>
  )
}

function Choice({ label, value, options, none, onChange }: { label: string; value: string; options: [string, string][]; none: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={`c-${label}`}>{label}</Label>
      <Select id={`c-${label}`} value={value} onChange={(e) => onChange(e.target.value)} className="w-full">
        <option value="">{none}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
    </div>
  )
}

/** A picked case study is copied into the proposal, so edits here don't change the library. */
function CasePicker({ data, cases, setData }: { data: ProposalData; cases: CaseStudy[]; setData: React.Dispatch<React.SetStateAction<ProposalData>> }) {
  const copies: Record<string, CaseStudy> = data.fields.caseStudies ?? {}
  // Case studies deleted from the library stay available in proposals that already use them.
  const gone = data.selectedCases.filter((id) => copies[id] && !cases.some((c) => c.id === id)).map((id) => ({ ...copies[id], id }))
  const rows = [...cases, ...gone]
  const toggle = (c: CaseStudy, on: boolean) =>
    setData((d) => ({
      ...d,
      selectedCases: on ? [...d.selectedCases.filter((id) => id !== c.id), c.id!] : d.selectedCases.filter((id) => id !== c.id),
      fields: on && !d.fields.caseStudies?.[c.id!] ? { ...d.fields, caseStudies: { ...d.fields.caseStudies, [c.id!]: structuredClone(c) } } : d.fields,
    }))
  const reset = (c: CaseStudy) => setData((d) => ({ ...d, fields: { ...d.fields, caseStudies: { ...d.fields.caseStudies, [c.id!]: structuredClone(c) } } }))
  const changed = (c: CaseStudy) => copies[c.id!] && JSON.stringify({ ...copies[c.id!], id: 0 }) !== JSON.stringify({ ...c, id: 0 })
  return (
    <Group title="Case studies">
      {rows.length ? (
        rows.map((c) => (
          <div key={c.id} className="flex items-center justify-between gap-2">
            <Check label={`${c.name || "Untitled"} (${CASE_TYPE_LABELS[c.type]})`} checked={data.selectedCases.includes(c.id!)} onChange={(on) => toggle(c, on)} />
            {data.selectedCases.includes(c.id!) && !gone.some((g) => g.id === c.id) && changed(c) && (
              <Button size="sm" variant="ghost" onClick={() => reset(c)} title="Use the library version again. Changes made in this proposal are lost.">
                Reset
              </Button>
            )}
          </div>
        ))
      ) : (
        <p className="text-sm text-muted-foreground">
          No case studies yet. Add them under{" "}
          <Link href="/settings?tab=cases" className="underline underline-offset-4">
            Case studies
          </Link>
          .
        </p>
      )}
    </Group>
  )
}

function Prices({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const rows = parseRows(value)
  const save = (next: typeof rows) => onChange(JSON.stringify(next))
  return (
    <Group title="Prices">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_6rem_auto] gap-2">
          <Input aria-label={`Item ${i + 1}`} value={r.service} onChange={(e) => save(rows.map((x, n) => (n === i ? { ...x, service: e.target.value } : x)))} />
          <Input aria-label={`Price ${i + 1}`} value={r.price} onChange={(e) => save(rows.map((x, n) => (n === i ? { ...x, price: e.target.value } : x)))} />
          <Button size="sm" variant="ghost" aria-label={`Remove item ${i + 1}`} onClick={() => save(rows.filter((_, n) => n !== i))}>
            ×
          </Button>
        </div>
      ))}
      <Button size="sm" variant="outline" onClick={() => save([...rows, { service: "", price: "" }])}>
        Add item
      </Button>
    </Group>
  )
}

function NameDialog({ open, name, onClose, onDone }: { open: boolean; name: string; onClose: () => void; onDone: (name: string) => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <div className="grid gap-1">
          <DialogTitle>Check the client name</DialogTitle>
          <DialogDescription>It was guessed from the website address. The AI uses it all through the proposal.</DialogDescription>
        </div>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            onDone(String(new FormData(e.currentTarget).get("name")).trim() || name)
          }}
        >
          <Input name="name" aria-label="Client name" defaultValue={name} autoFocus />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Not now
            </Button>
            <Button type="submit">Write the proposal</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
