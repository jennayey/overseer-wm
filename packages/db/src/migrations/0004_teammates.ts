/** The team list on /settings. A directory only: it has nothing to do with signing in. */
export const sql = /* sql */ `
create table if not exists shared.teammates (
  id integer generated always as identity primary key,
  name text not null,
  email text not null,
  role text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table shared.teammates enable row level security;
`
