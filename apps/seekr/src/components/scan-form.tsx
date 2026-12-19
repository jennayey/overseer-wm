"use client"

import { useState } from "react"
import { ScanSearch } from "lucide-react"
import { Button } from "@overseer/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@overseer/ui/card"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { RadioGroup, RadioGroupItem } from "@overseer/ui/radio-group"
import { parseUrlList } from "@overseer/crawl/queue"
import Link from "next/link"
import { SpellSettings } from "@/components/spell-settings"
import { CHECK_GROUPS } from "@/lib/checklist"
import { loadIgnoreWords, loadSpellLists } from "@/lib/ignore-words"
import type { ScanOptions } from "@/lib/types"
import { useChecklist } from "@/lib/use-checklist"

const MAX_BATCH = 25

export function ScanForm({
  onStart,
  onStartBatch,
  disabled,
}: {
  onStart: (options: ScanOptions) => void
  onStartBatch: (urls: string[], options: Omit<ScanOptions, "url">) => void
  disabled?: boolean
}) {
  const [url, setUrl] = useState("")
  const [bulk, setBulk] = useState(false)
  const [list, setList] = useState("")
  const [mode, setMode] = useState<ScanOptions["mode"]>("single")
  const [maxPages, setMaxPages] = useState(50)
  const checklist = useChecklist()
  const urls = parseUrlList(list)
  const off = CHECK_GROUPS.filter((g) => checklist.disabled.includes(g.id))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Scan a website</CardTitle>
        <CardDescription>
          Checks for dead buttons and links, broken links, typos, style, accessibility, SEO,
          social sharing tags, tracking, PageSpeed and console errors.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-6"
          onSubmit={(e) => {
            e.preventDefault()
            const options = {
              mode,
              maxPages,
              ignoreWords: loadIgnoreWords(),
              spellLists: loadSpellLists(),
              disabledChecks: checklist.disabled,
            }
            if (bulk) {
              if (urls.length) onStartBatch(urls.slice(0, MAX_BATCH), options)
              return
            }
            if (!url.trim()) return
            onStart({ url, ...options })
          }}
        >
          {bulk ? (
            <div className="grid gap-2">
              <Label htmlFor="url-list">Websites, one per line</Label>
              <textarea
                id="url-list"
                value={list}
                onChange={(e) => setList(e.target.value)}
                rows={6}
                placeholder={"https://example.com\nhttps://another-site.com"}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                required
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  {urls.length} {urls.length === 1 ? "site" : "sites"}
                  {urls.length > MAX_BATCH ? `; the first ${MAX_BATCH} will be scanned` : ""}. Each gets its own report, one
                  after another. Keep this tab open; it can stay in the background.
                </p>
                <Button type="submit" size="lg" className="h-11" disabled={disabled || !urls.length}>
                  <ScanSearch />
                  Scan {urls.length > 1 ? `${Math.min(urls.length, MAX_BATCH)} sites` : "site"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                aria-label="Website URL"
                placeholder="https://example.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="h-11 text-base"
                autoFocus
                required
              />
              <Button type="submit" size="lg" className="h-11" disabled={disabled}>
                <ScanSearch />
                Scan
              </Button>
            </div>
          )}
          <button
            type="button"
            className="-mt-3 w-fit text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
            onClick={() => setBulk((b) => !b)}
          >
            {bulk ? "Scan one site instead" : "Scan several sites at once"}
          </button>

          <div className="grid gap-6">
            <div className="grid gap-3">
              <Label>{bulk ? "What to scan on each site" : "What to scan"}</Label>
              <RadioGroup
                value={mode}
                onValueChange={(v) => setMode(v as ScanOptions["mode"])}
                className="grid gap-2"
              >
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem value="single" id="mode-single" />
                  This page only
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem value="crawl" id="mode-crawl" />
                  Crawl the whole site
                </label>
              </RadioGroup>
              {mode === "crawl" && (
                <div className="flex items-center gap-2 text-sm">
                  <Label htmlFor="max-pages" className="font-normal text-muted-foreground">
                    Up to
                  </Label>
                  <Input
                    id="max-pages"
                    type="number"
                    min={1}
                    max={200}
                    value={maxPages}
                    onChange={(e) => setMaxPages(Number(e.target.value) || 1)}
                    className="h-8 w-20"
                  />
                  <span className="text-muted-foreground">pages</span>
                </div>
              )}
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            {checklist.loading
              ? "Loading the team checklist…"
              : off.length
                ? `Turned off in the team checklist: ${off.map((g) => g.label).join(", ")}. `
                : "Every check in the team checklist is on. "}
            <Link href="/checklist" className="underline underline-offset-4 hover:text-foreground">
              Edit checklist
            </Link>
          </p>

          <SpellSettings />
        </form>
      </CardContent>
    </Card>
  )
}
