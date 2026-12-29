"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import { ListPagination } from "@overseer/reports/list-pagination"
import { ListToolbar } from "@overseer/reports/list-toolbar"
import { usePages } from "@overseer/reports/pages"
import { SettingRow } from "@overseer/reports/scan-settings"
import { matchesSearch } from "@overseer/reports/selection"
import { Button } from "@overseer/ui/button"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { Switch } from "@overseer/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import { addIgnoreWords, parseIgnoreWords, removeIgnoreWord, saveIgnoreWords, saveSpellLists, useIgnoreWords, useSpellLists, useTeamShared } from "@/lib/ignore-words"
import { SPELL_LIST_LABELS } from "@/lib/spell-settings"

/** Words the spell check never flags: the team's own, and the built-in lists. */
export function Keywords() {
  const words = useIgnoreWords()
  const lists = useSpellLists()
  const shared = useTeamShared()
  const [draft, setDraft] = useState("")
  const [search, setSearch] = useState("")
  /** A word, or "" for all of them. */
  const [removing, setRemoving] = useState<string | null>(null)
  const rows = words.filter((w) => matchesSearch(w, search, (x) => [x])).sort((a, b) => a.localeCompare(b))
  const pages = usePages(rows)

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className="grid grid-cols-[minmax(0,1fr)] content-start gap-4">
        <form
          className="grid gap-1.5"
          onSubmit={(e) => {
            e.preventDefault()
            const next = parseIgnoreWords(draft)
            if (!next.length) return
            addIgnoreWords(next)
            setDraft("")
          }}
        >
          <Label htmlFor="team-word">Words to ignore</Label>
          <div className="flex max-w-xl gap-2">
            <Input id="team-word" aria-describedby="team-word-text" placeholder="Brand or client names, separated by commas" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <Button type="submit" disabled={!draft.trim()}>
              <Plus />
              Add
            </Button>
          </div>
          <p id="team-word-text" className="text-sm text-muted-foreground">
            The spell check never flags these. {shared ? "Shared with everyone on the team." : "Saved in this browser only, because no database is connected."}
          </p>
        </form>
        {words.length > 0 && (
          <>
            <ListToolbar search={search} onSearch={setSearch} placeholder="Search Keywords">
              <Button variant="outline" size="sm" onClick={() => setRemoving("")}>
                Remove all
              </Button>
            </ListToolbar>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-3">Word</TableHead>
                    <TableHead className="pr-3 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pages.shown.map((w) => (
                    <TableRow key={w}>
                      <TableCell className="pl-3 font-medium">{w}</TableCell>
                      <TableCell className="py-1 pr-1 text-right">
                        <Button variant="ghost" size="sm" className="h-7" aria-label={`Remove ${w}`} onClick={() => setRemoving(w)}>
                          Remove
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!rows.length && (
                    <TableRow>
                      <TableCell colSpan={2} className="py-10 text-center text-muted-foreground">
                        No word matches this search.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            <ListPagination pages={pages} noun={["word", "words"]} />
          </>
        )}
        {!words.length && (
          <p className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">No words yet. You can also click Ignore word on a typo in any report.</p>
        )}
      </section>
      <section className="grid content-start gap-5">
        <div>
          <h2 className="text-sm font-medium">Built-in word lists</h2>
          <p className="text-sm text-muted-foreground">Words in a list that is on are never flagged.</p>
        </div>
        {SPELL_LIST_LABELS.map((l) => (
          <SettingRow key={l.id} label={l.label} description={l.hint} htmlFor={`list-${l.id}`}>
            <Switch id={`list-${l.id}`} aria-describedby={`list-${l.id}-text`} checked={lists[l.id]} onCheckedChange={(on) => saveSpellLists({ ...lists, [l.id]: on })} />
          </SettingRow>
        ))}
      </section>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={() => setRemoving(null)}
        title={removing ? `Remove "${removing}"?` : `Remove all ${words.length} words?`}
        description="The spell check can flag them again in new scans."
        confirmLabel="Remove"
        onConfirm={async () => {
          if (removing) removeIgnoreWord(removing)
          else saveIgnoreWords([])
          setRemoving(null)
        }}
      />
    </div>
  )
}
