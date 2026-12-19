/**
 * One Supabase database for the whole suite, one schema per app plus "shared".
 * None of these schemas are exposed by Supabase's public REST API, and row level security
 * is on with no policies, so only our servers (using the database connection) can read them.
 */
export const sql = `
create schema if not exists shared;
create schema if not exists seekr;
create schema if not exists dashboard;
create schema if not exists supertool;

create table if not exists shared.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table shared.settings enable row level security;
`
