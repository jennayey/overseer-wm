"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { isPrivateHost, normalizeInputUrl } from "@overseer/browser/url-guard"
import { parseUrlList } from "@overseer/crawl/queue"
import { Button } from "@overseer/ui/button"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { Select } from "@overseer/ui/select"
import { Textarea } from "@overseer/ui/textarea"
import { DEFAULT_PAGES, PAGE_LIMITS } from "@/lib/audit/pages"
import { attempt, call } from "@/lib/client"
import { useScans } from "./scan-provider"

type Named = { id: string; name: string }

function check(raw: string): string | null {
  try {
    const u = normalizeInputUrl(raw)
    return u.hostname.includes(".") || isPrivateHost(u.hostname) ? u.href : null
  } catch {
    return null
  }
}

export function NewAudit({ lists, partners, industries }: { lists: Named[]; partners: Named[]; industries: Named[] }) {
  const router = useRouter()
  const scans = useScans()
  const [text, setText] = useState("")
  const [list, setList] = useState("")
  const [listName, setListName] = useState("")
  const [partner, setPartner] = useState("")
  const [industry, setIndustry] = useState("")
  const [maxPages, setMaxPages] = useState(DEFAULT_PAGES)
  const [busy, setBusy] = useState(false)

  const { valid, invalid } = useMemo(() => {
    const valid = new Set<string>()
    const invalid: string[] = []
    for (const raw of parseUrlList(text)) {
      const url = check(raw)
      if (url) valid.add(url)
      else invalid.push(raw)
    }
    return { valid: [...valid], invalid }
  }, [text])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    await attempt(async () => {
      const { ids } = await call<{ ids: string[] }>("/api/audits", {
        body: { urls: valid, listId: list === "new" ? null : list, listName: list === "new" ? listName : "", partnerId: partner, industryId: industry },
      })
      scans.start(ids.map((id, i) => ({ id, host: new URL(valid[i]).hostname })), maxPages)
      router.push(ids.length === 1 ? `/audits/${ids[0]}` : "/")
      router.refresh()
    })
    setBusy(false)
  }

  const choose = (id: string, label: string, value: string, set: (v: string) => void, options: Named[], none: string) => (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select id={id} value={value} onChange={(e) => set(e.target.value)} className="w-full">
        <option value="">{none}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </Select>
    </div>
  )

  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-6">
      <div className="grid gap-2">
        <Label htmlFor="urls">Websites</Label>
        <Textarea id="urls" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"example.com\nanother-example.com"} className="font-mono" autoFocus />
        <p className="text-sm text-muted-foreground" role="status">
          {valid.length} website{valid.length === 1 ? "" : "s"} ready to scan
          {invalid.length > 0 && `. ${invalid.length} not recognized: ${invalid.slice(0, 5).join(", ")}${invalid.length > 5 ? "..." : ""}`}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {choose("list", "List", list, setList, [{ id: "new", name: "New list" }, ...lists], "No list")}
        {list === "new" && (
          <div className="grid gap-2">
            <Label htmlFor="list-name">Name of the new list</Label>
            <Input id="list-name" required value={listName} onChange={(e) => setListName(e.target.value)} />
          </div>
        )}
        {choose("partner", "Partner", partner, setPartner, partners, "No partner")}
        {choose("industry", "Industry", industry, setIndustry, industries, "No industry")}
        <div className="grid gap-2">
          <Label htmlFor="pages">Pages per website</Label>
          <Select id="pages" value={maxPages} onChange={(e) => setMaxPages(Number(e.target.value))} className="w-full">
            {PAGE_LIMITS.map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "Home page only" : `Up to ${n}`}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">Scanning runs in this tab, one website at a time. Keep the tab open; you can use the rest of Supertool while it runs.</p>
      <div>
        <Button type="submit" disabled={busy || !valid.length || valid.length > 500}>
          {busy ? "Starting" : `Scan ${valid.length || ""} website${valid.length === 1 ? "" : "s"}`}
        </Button>
        {valid.length > 500 && <span className="ml-3 text-sm text-destructive">Up to 500 websites at once.</span>}
      </div>
    </form>
  )
}
