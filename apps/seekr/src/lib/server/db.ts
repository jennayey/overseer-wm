import postgres from "postgres"

type Sql = ReturnType<typeof postgres>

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

let sql: Sql | null = null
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

export class DbNotConfigured extends Error {
  constructor() {
    super("No database is connected. Add Supabase in Vercel under Storage.")
  }
}

/** Shared connection. Creates the tables on first use. */
export async function db(): Promise<Sql> {
  if (!sql) sql = connect()
  if (!ready) ready = migrate(sql).catch((err) => {
    ready = null
    throw err
  })
  await ready
  return sql
}

/**
 * Tables live in their own "seekr" schema, which Supabase's public REST API does not expose,
 * and row level security is on with no policies. Only this server, using the database
 * connection, can read or write them; the public Supabase key in the browser cannot.
 */
async function migrate(sql: Sql) {
  await sql.begin(async (tx) => {
    // One instance migrates at a time.
    await tx`select pg_advisory_xact_lock(726354)`
    await tx.unsafe(`
      create schema if not exists seekr;

      create table if not exists seekr.scans (
        id text primary key,
        url text not null,
        site text not null,
        mode text not null,
        finished_at timestamptz not null,
        score integer not null,
        pages integer not null,
        issues integer not null,
        report jsonb not null,
        created_at timestamptz not null default now()
      );
      create index if not exists scans_site_finished_idx on seekr.scans (site, finished_at desc);
      create index if not exists scans_finished_idx on seekr.scans (finished_at desc);

      create table if not exists seekr.team_words (
        word_lower text primary key,
        word text not null,
        added_at timestamptz not null default now()
      );

      create table if not exists seekr.settings (
        key text primary key,
        value jsonb not null,
        updated_at timestamptz not null default now()
      );

      create table if not exists seekr.issue_status (
        site text not null,
        issue_id text not null,
        status text not null check (status in ('marked_fixed', 'verified', 'still_broken', 'ignored')),
        by_name text,
        pages jsonb not null default '[]',
        title text not null default '',
        message text not null default '',
        updated_at timestamptz not null default now(),
        primary key (site, issue_id)
      );

      alter table seekr.scans enable row level security;
      alter table seekr.issue_status enable row level security;
      alter table seekr.team_words enable row level security;
      alter table seekr.settings enable row level security;
    `)
    // Supabase's API roles get no access at all.
    await tx.unsafe(`
      do $$
      declare r text;
      begin
        foreach r in array array['anon', 'authenticated'] loop
          if exists (select 1 from pg_roles where rolname = r) then
            execute format('revoke all on schema seekr from %I', r);
            execute format('revoke all on all tables in schema seekr from %I', r);
          end if;
        end loop;
      end $$;
    `)
  })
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
