import "server-only"
import { db } from "@overseer/db"
import type { Teammate, TeammateInput } from "./teammate.ts"

/** The team list, stored in shared.teammates. A directory only; signing in still uses the shared password. */
export async function listTeammates(): Promise<Teammate[]> {
  const sql = await db()
  return sql<Teammate[]>`select id, name, email, role from shared.teammates order by id`
}

export async function addTeammate(t: TeammateInput): Promise<Teammate> {
  const sql = await db()
  const rows = await sql<Teammate[]>`
    insert into shared.teammates (name, email, role) values (${t.name}, ${t.email}, ${t.role})
    returning id, name, email, role
  `
  return rows[0]!
}

/** Null when the teammate no longer exists. */
export async function updateTeammate(id: number, t: TeammateInput): Promise<Teammate | null> {
  const sql = await db()
  const rows = await sql<Teammate[]>`
    update shared.teammates set name = ${t.name}, email = ${t.email}, role = ${t.role}, updated_at = now()
    where id = ${id}
    returning id, name, email, role
  `
  return rows[0] ?? null
}

export async function deleteTeammate(id: number): Promise<void> {
  const sql = await db()
  await sql`delete from shared.teammates where id = ${id}`
}
