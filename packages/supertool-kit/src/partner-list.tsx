"use client"

import { useMemo, useState } from "react"
import { Button } from "@overseer/ui/button"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { useUnsavedChanges } from "@overseer/ui/unsaved-changes"
import { imgUrl } from "./base-path.ts"
import { attempt, call } from "./client.ts"
import { newProposalData } from "./proposals/defaults.ts"
import { renderProposal } from "./proposals/render.ts"
import { normalizeHex, THEME_TOKENS, type ThemeKey } from "./proposals/theme.ts"
import type { Partner } from "./proposals/types.ts"
import { ImageField } from "./image-field.tsx"
import { ProposalPreview } from "./proposal-preview.tsx"

const NONE = {}
const BLANK: Partner = { id: "", name: "", logoImageId: null, theme: {} }

export function PartnerList({ partners, onSaved }: { partners: Partner[]; onSaved: () => void }) {
  const [draft, setDraft] = useState<Partner | null>(null)
  const [remove, setRemove] = useState<Partner | null>(null)

  if (draft)
    return (
      <PartnerEditor
        value={draft}
        onCancel={() => setDraft(null)}
        onSave={async (p) => {
          if (!(await attempt(() => call(p.id ? `/api/partners/${p.id}` : "/api/partners", { method: p.id ? "PUT" : "POST", body: p }), "Partner saved."))) return
          setDraft(null)
          onSaved()
        }}
      />
    )
  return (
    <div className="grid gap-4">
      <div>
        <Button onClick={() => setDraft(BLANK)}>New partner</Button>
      </div>
      {partners.length ? (
        <ul className="divide-y rounded-lg border bg-card">
          {partners.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.logoImageId ? <img src={imgUrl(p.logoImageId)} alt="" className="h-10 w-16 rounded border bg-zinc-800 object-contain p-1" /> : <span className="h-10 w-16 rounded border bg-muted" />}
              <span className="min-w-0 flex-1 font-medium wrap-anywhere">{p.name}</span>
              <span className="flex gap-1" aria-hidden>
                {THEME_TOKENS.slice(0, 3).map((t) => (
                  <span key={t.key} className="size-5 rounded-full border" style={{ background: p.theme[t.key] ?? t.default }} />
                ))}
              </span>
              <Button size="sm" variant="outline" onClick={() => setDraft(p)}>
                Edit
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setRemove(p)}>
                Delete
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">No partners yet. Proposals use the default look.</p>
      )}
      <ConfirmDialog
        open={!!remove}
        onOpenChange={() => setRemove(null)}
        title={`Delete the partner ${remove?.name}?`}
        description="Proposals that use it go back to the default look."
        confirmLabel="Delete"
        onConfirm={async () => {
          if (await attempt(() => call(`/api/partners/${remove!.id}`, { method: "DELETE" }), "Deleted.")) {
            setRemove(null)
            onSaved()
          }
        }}
      />
    </div>
  )
}

function PartnerEditor({ value, onSave, onCancel }: { value: Partner; onSave: (p: Partner) => Promise<void>; onCancel: () => void }) {
  const [partner, setPartner] = useState(value)
  const leave = useUnsavedChanges(partner)
  const [busy, setBusy] = useState(false)
  const pages = useMemo(() => {
    const data = newProposalData("audit")
    data.fields = { ...data.fields, clientName: "Example Client", execHeading: "What this proposal looks like", execParagraphs: "This is a preview with example text.", execCallout: "Colors change here as you pick them." }
    return renderProposal("audit", data, { partner }).pages.slice(0, 5)
  }, [partner])
  const color = (key: ThemeKey, hex: string | undefined) =>
    setPartner((p) => {
      const theme = { ...p.theme }
      if (hex) theme[key] = hex
      else delete theme[key]
      return { ...p, theme }
    })
  return (
    <form
      className="grid items-start gap-6 lg:grid-cols-[24rem_1fr]"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        await onSave(partner)
        setBusy(false)
      }}
    >
      <div className="grid gap-4">
        <div className="flex gap-2">
          <Button type="submit" disabled={busy || !partner.name.trim()}>
            {busy ? "Saving" : "Save"}
          </Button>
          <Button type="button" variant="outline" onClick={() => leave(onCancel)}>
            Cancel
          </Button>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="partner-name">Name</Label>
          <Input id="partner-name" value={partner.name} onChange={(e) => setPartner({ ...partner, name: e.target.value })} />
        </div>
        <ImageField label="Logo" hint="Shown on the dark cover, up to 200 px wide." kind="logo" value={partner.logoImageId} onChange={(id) => setPartner({ ...partner, logoImageId: id })} />
        <fieldset className="grid gap-3">
          <legend className="mb-2 text-sm font-medium">Colors</legend>
          {THEME_TOKENS.map((t) => (
            <ColorField key={t.key} label={t.label} hint={t.hint} value={partner.theme[t.key]} fallback={t.default} onChange={(hex) => color(t.key, hex)} />
          ))}
        </fieldset>
      </div>
      <ProposalPreview pages={pages} defaults={NONE} />
    </form>
  )
}

function ColorField({ label, hint, value, fallback, onChange }: { label: string; hint: string; value?: string; fallback: string; onChange: (hex: string | undefined) => void }) {
  const [text, setText] = useState(value ?? "")
  const change = (v: string) => {
    setText(v)
    const hex = normalizeHex(v.startsWith("#") || !v ? v : `#${v}`)
    if (hex || !v) onChange(hex ?? undefined)
  }
  return (
    <div className="grid grid-cols-[2.25rem_1fr_7rem] items-center gap-3">
      <input type="color" aria-label={`${label} color`} value={value ?? fallback} onChange={(e) => change(e.target.value)} className="h-9 w-9 cursor-pointer rounded-md border bg-transparent p-0.5" />
      <div>
        <p className="text-sm">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <Input aria-label={`${label} hex code`} value={text} placeholder={fallback} onChange={(e) => change(e.target.value)} />
    </div>
  )
}
