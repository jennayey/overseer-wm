"use client"

import { useId, useState } from "react"
import { Button } from "@overseer/ui/button"
import { Label } from "@overseer/ui/label"
import { imgUrl } from "@/lib/base-path"
import { attempt, uploadImage } from "@/lib/client"

export function ImageField({ label, hint, kind, value, onChange }: { label: string; hint?: string; kind: "logo" | "case" | "mockup"; value: string | null | undefined; onChange: (id: string | null) => void }) {
  const id = useId()
  const [busy, setBusy] = useState(false)
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setBusy(true)
    await attempt(async () => onChange(await uploadImage(kind, file)))
    setBusy(false)
  }
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value ? <img src={imgUrl(value)} alt="" className={`h-14 w-20 rounded-md border object-contain ${kind === "logo" ? "bg-zinc-800 p-1" : "bg-muted"}`} /> : null}
        <Button asChild variant="outline" size="sm">
          <label htmlFor={id} className="cursor-pointer">
            {busy ? "Uploading" : value ? "Replace" : "Upload"}
          </label>
        </Button>
        <input id={id} type="file" accept="image/*" className="sr-only" onChange={pick} disabled={busy} />
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            Remove
          </Button>
        )}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}
