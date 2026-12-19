import "server-only"
import postgres from "postgres"
import { migrations, privateSchemas } from "./migrations/index.ts"

export type Sql = ReturnType<typeof postgres>

/**
 * Finds the Postgres URL the Supabase integration adds on Vercel.
 * It is POSTGRES_URL, or <PREFIX>_POSTGRES_URL when a connection name was set.
 */
function databaseUrl(): string | undefined {
  const env = process.env
  if (env.POSTGRES_URL) return env.POSTGRES_URL
  const key = Object.keys(env).find((k) => k.endsWith("_POSTGRES_URL"))
  return key ? env[key] : undefined
}

export function dbConfigured() {
  return !!databaseUrl()
}

export class DbNotConfigured extends Error {
  constructor() {
    super("No database is connected. Add Supabase in Vercel under Storage.")
  }
}

let client: Sql | null = null
let ready: Promise<void> | null = null

function connect(): Sql {
  const raw = databaseUrl()
  if (!raw) throw new DbNotConfigured()
  // Supabase URLs carry extra query options (sslmode, supa=...) that postgres.js would send
  // to the server as settings, so strip them and set SSL here instead.
  const url = new URL(raw)
  url.search = ""
  const local = ["localhost", "127.0.0.1"].includes(url.hostname)
  return postgres(url.toString(), {
    // The Supabase pooler runs in transaction mode, which does not support prepared statements.
    prepare: false,
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: local ? false : "require",
    onnotice: () => {},
  })
}

/** Shared connection. Runs any missing migrations on first use. */
export async function db(): Promise<Sql> {
  if (!client) client = connect()
  if (!ready)
    ready = migrate(client).catch((err) => {
      ready = null
      throw err
    })
  await ready
  return client
}

async function migrate(sql: Sql) {
  await sql.begin(async (tx) => {
    // One server instance migrates at a time.
    await tx`select pg_advisory_xact_lock(726354)`
    await tx.unsafe(`
      create schema if not exists shared;
      create table if not exists shared.migrations (
        id text primary key,
        applied_at timestamptz not null default now()
      );
      alter table shared.migrations enable row level security;
    `)
    const done = new Set((await tx<{ id: string }[]>`select id from shared.migrations`).map((r) => r.id))
    for (const m of migrations) {
      if (done.has(m.id)) continue
      await tx.unsafe(m.sql)
      await tx`insert into shared.migrations (id) values (${m.id})`
    }
    // Supabase's API roles get no access to any app schema.
    await tx.unsafe(`
      do $$
      declare r text; s text;
      begin
        foreach r in array array['anon', 'authenticated'] loop
          if exists (select 1 from pg_roles where rolname = r) then
            foreach s in array array[${privateSchemas.map((s) => `'${s}'`).join(", ")}] loop
              execute format('revoke all on schema %I from %I', s, r);
              execute format('revoke all on all tables in schema %I from %I', s, r);
            end loop;
          end if;
        end loop;
      end $$;
    `)
  })
}

/** A cheap query. The keep-awake job calls it so Supabase Free never pauses the project. */
export async function ping(): Promise<void> {
  const sql = await db()
  await sql`select 1`
}

/** Turns database errors into a JSON response the UI can show. */
export function dbErrorResponse(err: unknown) {
  if (err instanceof DbNotConfigured) {
    return Response.json({ configured: false, error: err.message }, { status: 503 })
  }
  console.error("database error", err)
  const message = err instanceof Error ? err.message : String(err)
  return Response.json({ error: `Database error: ${message.slice(0, 300)}` }, { status: 500 })
}
