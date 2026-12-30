/** Which dashboard project a scan belongs to. The projects themselves live in Google Drive, so only their id is kept here. */
export const sql = `
  create table if not exists shared.scan_projects (
    tool text not null,
    scan_id text not null,
    project_id text not null,
    project_name text not null default '',
    -- Drive folder of the last saved files. Empty when they are not saved yet.
    folder_url text not null default '',
    connected_at timestamptz not null default now(),
    primary key (tool, scan_id)
  );
  create index if not exists scan_projects_project on shared.scan_projects (project_id);

  -- Questions the team said no to: "is this site that project?" (kind match, subject is the site)
  -- and "the platform looks different" (kind platform, subject is the platform that was found).
  create table if not exists shared.project_dismissals (
    project_id text not null,
    kind text not null check (kind in ('match', 'platform')),
    subject text not null,
    created_at timestamptz not null default now(),
    primary key (project_id, kind, subject)
  );

  alter table shared.scan_projects enable row level security;
  alter table shared.project_dismissals enable row level security;
`
