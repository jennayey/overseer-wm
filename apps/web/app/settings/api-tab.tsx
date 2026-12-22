"use client"

import { useRef, useState } from "react"
import type { SettingSummary } from "@overseer/settings"
import { announceApiKeysChanged } from "@overseer/ui/api-status"
import { Button } from "@overseer/ui/button"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { toast } from "@overseer/ui/sonner"
import { messageOf, send } from "./send"

function status(s: SettingSummary) {
  if (s.source === "none") return "Not set"
  return `Ends in ${s.hint}${s.source === "env" ? " (from an environment variable)" : ""}`
}

export function ApiTab({ initial }: { initial: SettingSummary[] }) {
  return (
    <div className="grid max-w-md gap-6">
      {initial.map((s) => (
        <KeyField key={s.key} initial={s} />
      ))}
    </div>
  )
}

/** One API key. It saves on Enter or when you leave the field; Escape drops what you typed. */
function KeyField({ initial }: { initial: SettingSummary }) {
  const [setting, setSetting] = useState(initial)
  const [value, setValue] = useState("")
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)
  // Only text entered while the field has focus is saved, so a browser that fills in the
  // Overseer password by itself can never store it as an API key.
  const typed = useRef(false)

  async function store(next: string, done: string) {
    const { setting: saved } = await send<{ setting: SettingSummary }>("POST", "/api/settings", {
      key: setting.key,
      value: next,
    })
    setSetting(saved)
    announceApiKeysChanged()
    toast.success(done, { description: setting.label })
  }

  async function save() {
    if (!typed.current || !value.trim() || saving) return
    setSaving(true)
    try {
      await store(value, "Key saved")
      setValue("")
      typed.current = false
    } catch (err) {
      toast.error("Key not saved", { description: messageOf(err) })
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    try {
      await store("", "Key removed")
      setConfirming(false)
    } catch (err) {
      toast.error("Key not removed", { description: messageOf(err) })
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex h-5 items-center justify-between">
        <Label htmlFor={setting.key}>{setting.label}</Label>
        {setting.source === "saved" ? (
          <Button
            variant="link"
            size="xs"
            className="px-0 text-muted-foreground"
            aria-label={`Remove ${setting.label}`}
            onClick={() => setConfirming(true)}
          >
            Remove
          </Button>
        ) : null}
      </div>
      <Input
        id={setting.key}
        type="password"
        autoComplete="new-password"
        data-1p-ignore
        data-lpignore="true"
        placeholder={status(setting)}
        value={value}
        readOnly={saving}
        onChange={(e) => {
          if (document.activeElement === e.target) typed.current = true
          setValue(e.target.value)
        }}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") save()
          if (e.key === "Escape") setValue("")
        }}
      />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Remove the ${setting.label}?`}
        description="Tools that use this key stop working until you add a new one, unless an environment variable is set."
        confirmLabel="Remove"
        onConfirm={remove}
      />
    </div>
  )
}
