/** Supertool: audits, proposals, case studies, partners, industries, and the images they use. */
export const sql = `
create table supertool.lists (
  id text primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create table supertool.images (
  id text primary key,
  kind text not null check (kind in ('logo', 'case', 'mockup', 'font')),
  mime text not null,
  bytes integer not null,
  data bytea not null,
  created_at timestamptz not null default now()
);

create table supertool.partners (
  id text primary key,
  name text not null,
  logo_image_id text references supertool.images(id) on delete set null,
  theme jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table supertool.industries (
  id text primary key,
  name text not null,
  context text not null default '',
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table supertool.audits (
  id text primary key,
  list_id text references supertool.lists(id) on delete set null,
  url text not null,
  host text not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  partner_id text references supertool.partners(id) on delete set null,
  industry_id text references supertool.industries(id) on delete set null,
  total_score integer,
  scores jsonb,
  audit_data jsonb,
  checklist_data jsonb,
  pagespeed_data jsonb,
  fail_label text,
  fail_detail text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz not null default now()
);
create index audits_list on supertool.audits (list_id);
create index audits_created on supertool.audits (created_at desc);

create table supertool.screenshots (
  id text primary key,
  audit_id text not null references supertool.audits(id) on delete cascade,
  page_url text not null,
  viewport text not null check (viewport in ('desktop', 'mobile')),
  bytes integer not null,
  data bytea not null,
  created_at timestamptz not null default now(),
  unique (audit_id, page_url, viewport)
);
create index screenshots_created on supertool.screenshots (created_at);

create table supertool.proposals (
  id text primary key,
  type text not null check (type in ('audit', 'website', 'ads')),
  audit_id text references supertool.audits(id) on delete cascade,
  title text not null default '',
  data jsonb not null,
  ready_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index proposals_one_per_audit on supertool.proposals (audit_id) where type = 'audit';

create table supertool.cases (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table supertool.config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table supertool.lists enable row level security;
alter table supertool.images enable row level security;
alter table supertool.partners enable row level security;
alter table supertool.industries enable row level security;
alter table supertool.audits enable row level security;
alter table supertool.screenshots enable row level security;
alter table supertool.proposals enable row level security;
alter table supertool.cases enable row level security;
alter table supertool.config enable row level security;
`
