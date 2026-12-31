"use client"

import { useMemo, useState } from "react"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { Select } from "@overseer/ui/select"
import { Textarea } from "@overseer/ui/textarea"
import { useUnsavedChanges } from "@overseer/ui/unsaved-changes"
import { attempt, call } from "./client.ts"
import { setByPath } from "./proposals/edit.ts"
import { blankCampaign, CASE_TYPE_LABELS, caseStudyPages, newCase, onlyOwnParts } from "./proposals/render-case.ts"
import type { CaseStudy, CaseType } from "./proposals/types.ts"
import { ImageField } from "./image-field.tsx"
import { ProposalPreview } from "./proposal-preview.tsx"

const NONE = {}

export function CaseLibrary({ cases, onSaved }: { cases: CaseStudy[]; onSaved: () => void }) {
  const [draft, setDraft] = useState<CaseStudy | null>(null)
  const [remove, setRemove] = useState<CaseStudy | null>(null)
  const [busy, setBusy] = useState(false)

  if (draft)
    return (
      <CaseEditor
        value={draft}
        onChange={setDraft}
        busy={busy}
        onCancel={() => setDraft(null)}
        onSave={async () => {
          setBusy(true)
          if (await attempt(() => call(draft.id ? `/api/cases/${draft.id}` : "/api/cases", { method: draft.id ? "PUT" : "POST", body: draft.id ? draft : onlyOwnParts(draft) }), "Case study saved.")) {
            setDraft(null)
            onSaved()
          }
          setBusy(false)
        }}
      />
    )

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setDraft(newCase())}>
          New case study
        </Button>
      </div>
      {cases.length ? (
        <ul className="divide-y rounded-lg border bg-card">
          {cases.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium wrap-anywhere">{c.name}</p>
                <p className="truncate text-sm text-muted-foreground">{c.meta}</p>
              </div>
              <Badge variant="outline">{CASE_TYPE_LABELS[c.type]}</Badge>
              <Button size="sm" variant="outline" onClick={() => setDraft(c)}>
                Edit
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setRemove(c)}>
                Delete
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">No case studies yet.</p>
      )}
      <ConfirmDialog
        open={!!remove}
        onOpenChange={() => setRemove(null)}
        title={`Delete the case study ${remove?.name}?`}
        description="Proposals that already use it keep their copy."
        confirmLabel="Delete"
        onConfirm={async () => {
          if (await attempt(() => call(`/api/cases/${remove!.id}`, { method: "DELETE" }), "Deleted.")) {
            setRemove(null)
            onSaved()
          }
        }}
      />
    </div>
  )
}

function CaseEditor({ value, onChange, onSave, onCancel, busy }: { value: CaseStudy; onChange: (c: CaseStudy) => void; onSave: () => void; onCancel: () => void; busy: boolean }) {
  // Only picking a category is nothing to lose, so it does not count as a change.
  const leave = useUnsavedChanges({ ...value, type: null })
  const pages = useMemo(() => caseStudyPages(value, { id: value.id ?? "new", edit: false, cv: "", footer: "", label: "CASE STUDY" }), [value])
  const set = (path: string, v: unknown) => {
    const next = structuredClone(value)
    setByPath(next, path, v)
    onChange(next)
  }
  const field = (path: string, label: string, current: string, rows?: number) => (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5" key={path}>
      <Label htmlFor={path}>{label}</Label>
      {rows ? <Textarea id={path} rows={rows} value={current} onChange={(e) => set(path, e.target.value)} /> : <Input id={path} value={current} onChange={(e) => set(path, e.target.value)} />}
    </div>
  )
  const list = (path: "metrics" | "stats", parts: [string, string][], blank: object) => (
    <fieldset className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <legend className="mb-2 text-sm font-medium">Numbers</legend>
      {(value[path] as unknown as Record<string, string>[]).map((row, i) => (
        <div key={i} className="grid grid-cols-2 gap-2 rounded-lg border p-3">
          {parts.map(([k, l]) => (
            <Input key={k} aria-label={`${l} ${i + 1}`} placeholder={l} value={row[k]} onChange={(e) => set(`${path}.${i}.${k}`, e.target.value)} />
          ))}
          <Button type="button" size="sm" variant="ghost" className="justify-self-start" onClick={() => set(path, (value[path] as unknown[]).filter((_, n) => n !== i))}>
            Remove
          </Button>
        </div>
      ))}
      <Button type="button" size="sm" variant="outline" className="justify-self-start" onClick={() => set(path, [...value[path], blank])}>
        Add number
      </Button>
    </fieldset>
  )
  return (
    <form
      className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[24rem_minmax(0,1fr)]"
      onSubmit={(e) => {
        e.preventDefault()
        onSave()
      }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <div className="flex gap-2">
          <Button type="submit" disabled={busy || !value.name.trim()}>
            {busy ? "Saving" : "Save"}
          </Button>
          <Button type="button" variant="outline" onClick={() => leave(onCancel)}>
            Cancel
          </Button>
        </div>
        {!value.id && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
            <Label htmlFor="type">Category</Label>
            <Select id="type" className="w-full" value={value.type} onChange={(e) => set("type", e.target.value)}>
              {(["website", "organic", "ads"] as CaseType[]).map((t) => (
                <option key={t} value={t}>
                  {CASE_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </div>
        )}
        {field("name", "Name", value.name)}
        {field("meta", "Small line under the name", value.meta)}
        {value.type === "website" && (
          <>
            <ImageField label="Before picture" kind="case" value={value.beforeImage} onChange={(id) => set("beforeImage", id)} />
            {field("beforeLabel", "Before label", value.beforeLabel)}
            <ImageField label="After picture" kind="case" value={value.afterImage} onChange={(id) => set("afterImage", id)} />
            {field("afterLabel", "After label", value.afterLabel)}
            {list("metrics", [["label", "Label"], ["value", "Value"], ["change", "Change"], ["from", "From"]], { label: "", value: "", change: "", from: "" })}
          </>
        )}
        {value.type === "organic" && (
          <>
            {field("description", "Description", value.description, 4)}
            <ImageField label="Content picture 1" kind="case" value={value.contentImage1} onChange={(id) => set("contentImage1", id)} />
            <ImageField label="Content picture 2" kind="case" value={value.contentImage2} onChange={(id) => set("contentImage2", id)} />
            {list("stats", [["label", "Label"], ["value", "Value"], ["sub", "Small text"]], { label: "", value: "", sub: "", show: true })}
          </>
        )}
        {value.type === "ads" && (
          <>
            {value.campaigns.map((c, i) => (
              <fieldset key={i} className="grid gap-2 rounded-lg border p-3">
                <legend className="px-1 text-sm font-medium">{c.variant === "after" ? "After" : "Before"}</legend>
                {field(`campaigns.${i}.label`, "Label", c.label)}
                {field(`campaigns.${i}.period`, "Period", c.period)}
                {c.stats.map((s, n) => (
                  <div key={n} className="grid grid-cols-2 gap-2">
                    <Input aria-label={`Stat ${n + 1} label`} placeholder="Label" value={s.label} onChange={(e) => set(`campaigns.${i}.stats.${n}.label`, e.target.value)} />
                    <Input aria-label={`Stat ${n + 1} value`} placeholder="Value" value={s.value} onChange={(e) => set(`campaigns.${i}.stats.${n}.value`, e.target.value)} />
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-2">
                  {(["label", "value", "sublabel", "cost", "costLabel"] as const).map((k) => (
                    <Input key={k} aria-label={`Result ${k}`} placeholder={{ label: "Result label", value: "Result", sublabel: "Small text", cost: "Cost", costLabel: "Cost label" }[k]} value={c.result[k]} onChange={(e) => set(`campaigns.${i}.result.${k}`, e.target.value)} />
                  ))}
                </div>
                <Button type="button" size="sm" variant="ghost" className="justify-self-start" onClick={() => set("campaigns", value.campaigns.filter((_, n) => n !== i))}>
                  Remove
                </Button>
              </fieldset>
            ))}
            <div className="flex gap-2">
              {(["before", "after"] as const).map((v) => (
                <Button key={v} type="button" size="sm" variant="outline" onClick={() => set("campaigns", [...value.campaigns, blankCampaign(v)])}>
                  Add {v} campaign
                </Button>
              ))}
            </div>
          </>
        )}
        {field("testimonial", "Testimonial", value.testimonial, 3)}
      </div>
      <ProposalPreview pages={pages} defaults={NONE} />
    </form>
  )
}
