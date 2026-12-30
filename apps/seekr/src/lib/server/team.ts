import { normalizeSpellLists, type SpellLists } from "@overseer/seekr-kit/spell-settings.ts"
import { db } from "@overseer/db"

export interface TeamSettings {
  words: string[]
  spellLists: SpellLists
}

export async function getTeamSettings(): Promise<TeamSettings> {
  const sql = await db()
  const words = await sql<{ word: string }[]>`select word from seekr.team_words order by added_at, word`
  const lists = await sql<{ value: unknown }[]>`select value from seekr.settings where key = 'spell-lists'`
  return { words: words.map((w) => w.word), spellLists: normalizeSpellLists(lists[0]?.value) }
}

export interface TeamUpdate {
  addWords?: string[]
  removeWord?: string
  clearWords?: boolean
  spellLists?: unknown
}

export async function updateTeamSettings(update: TeamUpdate): Promise<TeamSettings> {
  const sql = await db()
  await sql.begin(async (tx) => {
    if (update.clearWords) await tx`delete from seekr.team_words`
    if (typeof update.removeWord === "string") {
      await tx`delete from seekr.team_words where word_lower = ${update.removeWord.trim().toLowerCase()}`
    }
    const add = (update.addWords ?? [])
      .filter((w): w is string => typeof w === "string")
      .map((w) => w.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 500)
    for (const word of add) {
      await tx`
        insert into seekr.team_words (word_lower, word) values (${word.toLowerCase()}, ${word})
        on conflict (word_lower) do nothing
      `
    }
    if (update.spellLists !== undefined) {
      const value = normalizeSpellLists(update.spellLists)
      await tx`
        insert into seekr.settings (key, value) values ('spell-lists', ${tx.json(value as never)})
        on conflict (key) do update set value = excluded.value, updated_at = now()
      `
    }
  })
  return getTeamSettings()
}
