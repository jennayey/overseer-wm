/**
 * Seekr's tables, moved as they were from Seekr's own database code. "if not exists" keeps
 * existing data when the suite is pointed at the Supabase project Seekr already uses.
 */
export const sql = `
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
`
