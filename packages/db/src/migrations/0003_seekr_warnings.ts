/**
 * Seekr shows an issue count and a warnings count instead of a score (2026-12-19).
 * issues keeps its name; from this migration on it holds only issues, and warnings is new.
 * Older rows keep their old total in issues and have no warnings count.
 */
export const sql = /* sql */ `
alter table seekr.scans add column if not exists warnings integer;
`
