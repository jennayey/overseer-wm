"use client"

import { useState } from "react"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { Checkbox } from "@overseer/ui/checkbox"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { Textarea } from "@overseer/ui/textarea"
import { useUnsavedChanges } from "@overseer/ui/unsaved-changes"
import { type ChecklistItem, CODE_CHECK_IDS, DEFAULT_CHECKLIST, hasNoCheck, type Industry } from "./checklist.ts"
import { attempt, call } from "./client.ts"

export function SharedChecklist({ items, onSaved }: { items: ChecklistItem[]; onSaved: () => void }) {
  const [draft, setDraft] = useState(items)
  const [saved, setSaved] = useState(items)
  const [busy, setBusy] = useState(false)
  useUnsavedChanges(draft, { saved })
  const save = async () => {
    setBusy(true)
    if (await attempt(() => call("/api/checklist", { method: "PUT", body: { items: draft } }), "Checklist saved. New scans use it.")) {
      setSaved(draft)
      onSaved()
    }
    setBusy(false)
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Items items={draft} onChange={setDraft} />
      <div className="flex gap-2">
        <Button onClick={save} disabled={busy}>
          Save checklist
        </Button>
        <Button variant="outline" onClick={() => setDraft(DEFAULT_CHECKLIST)}>
          Back to the original checks
        </Button>
      </div>
    </div>
  )
}

function Items({ items, onChange }: { items: ChecklistItem[]; onChange: (items: ChecklistItem[]) => void }) {
  const set = (i: number, patch: Partial<ChecklistItem>) => onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x)))
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <ul className="divide-y rounded-lg border bg-card">
        {items.map((item, i) => {
          const builtIn = item.type === "code" && CODE_CHECK_IDS.includes(item.id)
          return (
            <li key={item.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-start gap-3 px-4 py-3">
              <Checkbox className="mt-2.5" aria-label={`Use ${item.label}`} checked={item.enabled} onCheckedChange={(v) => set(i, { enabled: v === true })} />
              <div className="grid gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Input aria-label="Name" value={item.label} onChange={(e) => set(i, { label: e.target.value })} className="max-w-72" />
                  <Badge variant="outline">{item.type === "code" ? "Code" : "Visual"}</Badge>
                  {hasNoCheck(item) && <Badge variant="secondary">No automatic check</Badge>}
                </div>
                {builtIn ? <p className="text-sm text-muted-foreground">{item.text}</p> : <Textarea aria-label="What to look for" rows={2} value={item.text} onChange={(e) => set(i, { text: e.target.value })} />}
              </div>
              {!builtIn && (
                <Button size="sm" variant="ghost" onClick={() => onChange(items.filter((_, n) => n !== i))}>
                  Remove
                </Button>
              )}
            </li>
          )
        })}
        {!items.length && <li className="px-4 py-6 text-center text-sm text-muted-foreground">No checks here yet.</li>}
      </ul>
      <Button size="sm" variant="outline" className="justify-self-start" onClick={() => onChange([...items, { id: `custom-${Date.now().toString(36)}`, label: "New check", type: "gemini", enabled: true, text: "" }])}>
        Add visual check
      </Button>
      <p className="text-sm text-muted-foreground">Gemini answers a visual check by looking at screenshots. Write it as a question, such as &quot;Is there a clear button to book?&quot;</p>
    </div>
  )
}

export function Industries({ industries, onSaved }: { industries: Industry[]; onSaved: () => void }) {
  const [draft, setDraft] = useState<Industry | null>(null)
  /** The one being edited, as it was when it was opened. */
  const [start, setStart] = useState<Industry | null>(null)
  const leave = useUnsavedChanges(draft ?? start, { saved: start })
  const edit = (industry: Industry) => {
    setStart(industry)
    setDraft(industry)
  }
  const [remove, setRemove] = useState<Industry | null>(null)
  if (draft)
    return (
      <form
        className="grid max-w-3xl gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!(await attempt(() => call(draft.id ? `/api/industries/${draft.id}` : "/api/industries", { method: draft.id ? "PUT" : "POST", body: draft }), "Industry saved."))) return
          setDraft(null)
          onSaved()
        }}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="industry-name">Name</Label>
          <Input id="industry-name" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="industry-context">What the AI should know about this kind of business</Label>
          <Textarea id="industry-context" rows={5} value={draft.context} onChange={(e) => setDraft({ ...draft, context: e.target.value })} />
        </div>
        <Items items={draft.items} onChange={(items) => setDraft({ ...draft, items })} />
        <div className="flex gap-2">
          <Button type="submit">Save</Button>
          <Button type="button" variant="outline" onClick={() => leave(() => setDraft(null))}>
            Cancel
          </Button>
        </div>
      </form>
    )
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <Button onClick={() => edit({ id: "", name: "", context: "", items: [] })}>New industry</Button>
      </div>
      <ul className="divide-y rounded-lg border bg-card">
        {industries.map((i) => (
          <li key={i.id} className="flex items-center gap-3 px-4 py-3">
            <span className="flex-1 font-medium">{i.name}</span>
            <span className="text-sm text-muted-foreground">
              {i.items.length} extra check{i.items.length === 1 ? "" : "s"}
            </span>
            <Button size="sm" variant="outline" onClick={() => edit(i)}>
              Edit
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRemove(i)}>
              Delete
            </Button>
          </li>
        ))}
        {!industries.length && <li className="px-4 py-6 text-center text-sm text-muted-foreground">No industries yet.</li>}
      </ul>
      <ConfirmDialog
        open={!!remove}
        onOpenChange={() => setRemove(null)}
        title={`Delete the industry ${remove?.name}?`}
        description="Audits that use it keep their results."
        confirmLabel="Delete"
        onConfirm={async () => {
          if (await attempt(() => call(`/api/industries/${remove!.id}`, { method: "DELETE" }), "Deleted.")) {
            setRemove(null)
            onSaved()
          }
        }}
      />
    </div>
  )
}
