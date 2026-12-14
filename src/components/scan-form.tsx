"use client"

import { useState } from "react"
import { ScanSearch } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { parseIgnoreWords, saveIgnoreWords, useIgnoreWords } from "@/lib/ignore-words"
import type { ScanOptions } from "@/lib/types"

export function ScanForm({
  onStart,
  disabled,
}: {
  onStart: (options: ScanOptions) => void
  disabled?: boolean
}) {
  const [url, setUrl] = useState("")
  const [mode, setMode] = useState<ScanOptions["mode"]>("single")
  const [maxPages, setMaxPages] = useState(50)
  // Prefilled with the words saved from earlier scans and "Ignore word" clicks until edited.
  const saved = useIgnoreWords()
  const [edited, setIgnore] = useState<string | null>(null)
  const ignore = edited ?? saved.join(", ")

  return (
    <Card>
      <CardHeader>
        <CardTitle>Scan a website</CardTitle>
        <CardDescription>
          Checks for dead buttons and links, broken links, typos, style inconsistencies,
          accessibility, SEO and console errors.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-6"
          onSubmit={(e) => {
            e.preventDefault()
            if (!url.trim()) return
            onStart({
              url,
              mode,
              maxPages,
              ignoreWords: saveIgnoreWords(parseIgnoreWords(ignore)),
            })
          }}
        >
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

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="grid gap-3">
              <Label>What to scan</Label>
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
            <div className="grid content-start gap-3">
              <Label htmlFor="ignore">Words to ignore in spell check</Label>
              <Input
                id="ignore"
                placeholder="Brand names, product names, e.g. Seekr, Shopify"
                value={ignore}
                onChange={(e) => setIgnore(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Separate words with commas. This list is remembered in this browser.
              </p>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
