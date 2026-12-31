"use client"

import { useEffect, useRef, useState } from "react"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { toast } from "@overseer/ui/sonner"
import { cn } from "@overseer/ui/utils"
import type { SettingSummary } from "./index.ts"
import { recheckSettings } from "./missing-settings.tsx"
import { messageOf, send } from "./send.ts"

function status(s: Secret) {
  if (s.source === "none") return "Not set"
  return `Ends in ${s.hint}${s.source === "env" ? " (from an environment variable)" : ""}`
}

/**
 * The API keys every Overseer app shares. Each app's settings page shows this same form. It talks to
 * the home app, which answers for every app on the shared domain.
 */
export function ApiKeys({ initial }: { initial?: SettingSummary[] }) {
  const [keys, setKeys] = useState(initial)
  const [problem, setProblem] = useState("")

  useEffect(() => {
    if (initial) return
    let live = true
    send<{ settings: SettingSummary[] }>("GET", "/api/settings").then(
      (r) => live && setKeys(r.settings),
      (err) => live && setProblem(messageOf(err)),
    )
    return () => {
      live = false
    }
  }, [initial])

  if (problem) return <p role="alert" className="text-sm font-medium">{problem}</p>
  if (!keys) return <p className="text-sm text-muted-foreground">Loading the API keys…</p>
  return (
    <div className="grid max-w-md gap-6">
      {keys.map((s) => (
        <KeyField key={s.key} initial={s} />
      ))}
    </div>
  )
}

/** The Global tab of an app's settings page. */
export function GlobalSettings() {
  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted-foreground">
        These keys are shared. A change here applies to every Overseer app. The team list is in{" "}
        {/* A plain link: the home app is its own zone. */}
        <a href="/settings" className="underline underline-offset-4 hover:text-foreground">
          Dashboard settings
        </a>
        .
      </p>
      <ApiKeys />
    </div>
  )
}

/** Green when a key is set, gray when not. It does not test the key. */
function KeyBadge({ on }: { on: boolean }) {
  return (
    <Badge variant="outline" className={cn("gap-1.5", on ? "border-green-200 bg-green-50 text-green-800" : "bg-muted text-muted-foreground")}>
      <span aria-hidden className={cn("size-2 rounded-full", on ? "bg-green-600" : "bg-zinc-400")} />
      {on ? "Connected" : "Not connected"}
    </Badge>
  )
}

/** One API key. */
function KeyField({ initial }: { initial: SettingSummary }) {
  return (
    <SecretField
      id={initial.key}
      label={initial.label}
      noun="Key"
      initial={initial}
      removeNote="Tools that use this key stop working until you add a new one, unless an environment variable is set."
      store={async (value) =>
        (await send<{ setting: SettingSummary }>("POST", "/api/settings", { key: initial.key, value })).setting
      }
    />
  )
}

type Secret = Pick<SettingSummary, "source" | "hint">

/**
 * A secret that is hidden once saved. It saves on Enter or when you leave the field; Escape drops what you
 * typed. `store` saves the value ("" removes it) and returns what may be shown of it.
 */
export function SecretField({
  id,
  label,
  noun,
  initial,
  removeNote,
  store: storeValue,
}: {
  id: string
  label: string
  /** What the toasts call it, such as Key. */
  noun: string
  initial: Secret
  removeNote: string
  store: (value: string) => Promise<Secret>
}) {
  const [setting, setSetting] = useState(initial)
  const [value, setValue] = useState("")
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)
  // Only text entered while the field has focus is saved, so a browser that fills in the
  // Overseer password by itself can never store it as an API key.
  const typed = useRef(false)

  async function store(next: string, done: string) {
    setSetting(await storeValue(next))
    recheckSettings()
    toast.success(done, { description: label })
  }

  async function save() {
    if (!typed.current || !value.trim() || saving) return
    setSaving(true)
    try {
      await store(value, `${noun} saved`)
      setValue("")
      typed.current = false
    } catch (err) {
      toast.error(`${noun} not saved`, { description: messageOf(err) })
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    try {
      await store("", `${noun} removed`)
      setConfirming(false)
    } catch (err) {
      toast.error(`${noun} not removed`, { description: messageOf(err) })
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex h-6 items-center gap-2">
        <Label htmlFor={id}>{label}</Label>
        <KeyBadge on={setting.source !== "none"} />
        {setting.source === "saved" ? (
          <Button
            variant="link"
            size="xs"
            className="ml-auto px-0 text-muted-foreground"
            aria-label={`Remove ${label}`}
            onClick={() => setConfirming(true)}
          >
            Remove
          </Button>
        ) : null}
      </div>
      <Input
        id={id}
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
        title={`Remove the ${label}?`}
        description={removeNote}
        confirmLabel="Remove"
        onConfirm={remove}
      />
    </div>
  )
}
