"use client"

import { useState } from "react"
import { ChevronDown, Plus, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  addIgnoreWords,
  parseIgnoreWords,
  removeIgnoreWord,
  saveIgnoreWords,
  saveSpellLists,
  useIgnoreWords,
  useSpellLists,
  useTeamShared,
} from "@/lib/ignore-words"
import { SPELL_LIST_LABELS } from "@/lib/spell-settings"
import { cn } from "@/lib/utils"

/** Spell check settings: built-in word list switches and the team word list. */
export function SpellSettings() {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState("")
  const lists = useSpellLists()
  const words = useIgnoreWords()
  const shared = useTeamShared()

  const add = () => {
    const parsed = parseIgnoreWords(draft)
    if (!parsed.length) return
    addIgnoreWords(parsed)
    setDraft("")
  }

  return (
    <div className="rounded-lg border">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-medium"
      >
        <span>
          Spell check settings
          <span className="ml-2 font-normal text-muted-foreground">
            {words.length} {words.length === 1 ? "word" : "words"} in team list
          </span>
        </span>
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="grid gap-6 border-t px-4 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="grid content-start gap-3">
            <Label>Built-in word lists</Label>
            <p className="text-xs text-muted-foreground">
              Words in these lists are never flagged as typos.
            </p>
            {SPELL_LIST_LABELS.map((l) => (
              <label key={l.id} className="flex items-start gap-2 text-sm">
                <Checkbox
                  checked={lists[l.id]}
                  onCheckedChange={(v) => saveSpellLists({ ...lists, [l.id]: v === true })}
                  className="mt-0.5"
                />
                <span>
                  {l.label}
                  <span className="block text-xs text-muted-foreground">{l.hint}</span>
                </span>
              </label>
            ))}
          </div>

          <div className="grid content-start gap-3">
            <Label htmlFor="team-word">Team word list</Label>
            <p className="text-xs text-muted-foreground">
              Brand names, client names or other words your team uses. Paste many at once,
              separated by commas.{" "}
              {shared ? "Shared with everyone on your team." : "Saved in this browser only, because no database is connected."}
            </p>
            <div className="flex gap-2">
              <Input
                id="team-word"
                placeholder="e.g. Seekr, jennayey, Webflow"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    add()
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={add} disabled={!draft.trim()}>
                <Plus />
                Add
              </Button>
            </div>
            {words.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {words.map((w) => (
                  <Badge key={w} variant="secondary" className="gap-1 pr-1 font-normal">
                    {w}
                    <button
                      type="button"
                      onClick={() => removeIgnoreWord(w)}
                      aria-label={`Remove ${w}`}
                      className="rounded-sm p-0.5 hover:bg-foreground/10"
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs text-muted-foreground"
                  onClick={() => saveIgnoreWords([])}
                >
                  Clear all
                </Button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No words yet. You can also click Ignore word on a typo in any report.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
