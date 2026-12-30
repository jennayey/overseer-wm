"use client"

import { useState, type FormEvent } from "react"
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import type { Teammate } from "@overseer/settings/teammate"
import { Button } from "@overseer/ui/button"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@overseer/ui/dialog"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { BarActions } from "@overseer/ui/suite-header"
import { toast } from "@overseer/ui/sonner"
import { leaveForm, useUnsavedChanges } from "@overseer/ui/unsaved-changes"
import { messageOf, send } from "@overseer/settings/send"

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium"
    >
      {Array.from(name)[0]?.toUpperCase() ?? <PlusIcon className="size-4" />}
    </span>
  )
}

const details = (t: Teammate) => [t.email, t.role].filter(Boolean).join(" · ")

export function TeamTab({ initial }: { initial: Teammate[] }) {
  const [team, setTeam] = useState(initial)
  // What each dialog shows stays set while it closes, so its text does not vanish mid-animation.
  const [editing, setEditing] = useState<Teammate | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [removing, setRemoving] = useState<Teammate | null>(null)
  const [removeOpen, setRemoveOpen] = useState(false)

  function openEditor(t: Teammate | null) {
    setEditing(t)
    setEditOpen(true)
  }

  function saved(t: Teammate) {
    setTeam((all) => (editing ? all.map((x) => (x.id === t.id ? t : x)) : [...all, t]))
    setEditOpen(false)
    toast.success(editing ? "Teammate saved" : "Teammate added", { description: t.name })
  }

  async function remove() {
    if (!removing) return
    try {
      await send("DELETE", `/api/team/${removing.id}`)
      setTeam((all) => all.filter((x) => x.id !== removing.id))
      setRemoveOpen(false)
      toast.success("Teammate deleted", { description: removing.name })
    } catch (err) {
      toast.error("Teammate not deleted", { description: messageOf(err) })
    }
  }

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold tracking-tight">Team</h2>
        <BarActions>
          <Button size="sm" variant="outline" onClick={() => openEditor(null)}>
            <PlusIcon /> Add teammate
          </Button>
        </BarActions>
      </div>
      {team.length ? (
        <ul className="divide-y rounded-lg border bg-card">
          {team.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-3 py-1.5">
              <Avatar name={t.name} />
              <div className="min-w-0 flex-1 text-sm wrap-anywhere">
                <p className="font-medium">{t.name}</p>
                <p className="text-muted-foreground">{details(t)}</p>
              </div>
              <Button variant="ghost" size="icon-sm" aria-label={`Edit ${t.name}`} onClick={() => openEditor(t)}>
                <PencilIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${t.name}`}
                onClick={() => {
                  setRemoving(t)
                  setRemoveOpen(true)
                }}
              >
                <Trash2Icon />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No teammates yet.</p>
      )}

      <Dialog open={editOpen} onOpenChange={() => leaveForm(FORM, () => setEditOpen(false))}>
        <DialogContent>
          <TeammateForm teammate={editing} onSaved={saved} />
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title={`Delete ${removing?.name ?? ""}?`}
        description="They will be removed from the team list. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={remove}
      />
    </div>
  )
}

const FORM = "teammate"

function TeammateForm({ teammate, onSaved }: { teammate: Teammate | null; onSaved: (t: Teammate) => void }) {
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ name: teammate?.name ?? "", email: teammate?.email ?? "", role: teammate?.role ?? "" })
  useUnsavedChanges(form, { id: FORM })

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const { teammate: next } = teammate
        ? await send<{ teammate: Teammate }>("PATCH", `/api/team/${teammate.id}`, form)
        : await send<{ teammate: Teammate }>("POST", "/api/team", form)
      onSaved(next)
    } catch (err) {
      toast.error("Teammate not saved", { description: messageOf(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <div className="flex items-center gap-3 border-b pb-5">
        <Avatar name={teammate?.name ?? ""} />
        <div className="min-w-0 wrap-anywhere">
          <DialogTitle>{teammate?.name ?? "New teammate"}</DialogTitle>
          <DialogDescription>{teammate ? details(teammate) : "Add them to the team list"}</DialogDescription>
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="teammate-name">Name</Label>
        <Input id="teammate-name" name="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={200} autoComplete="off" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="teammate-email">Email</Label>
        <Input
          id="teammate-email"
          name="email"
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          maxLength={200}
          autoComplete="off"
          required
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="teammate-role">Role</Label>
        <Input id="teammate-role" name="role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} maxLength={200} autoComplete="off" />
      </div>
      <Button type="submit" disabled={saving} className="justify-self-end">
        Save
      </Button>
    </form>
  )
}
