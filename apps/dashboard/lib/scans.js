// What Seekr and Supertool can do with a project: read the list, save scan files to its
// Drive folder, and (Seekr) add QA tasks and read their status.

/** Where each tool's scan files go inside a project's Drive folder. Change the paths here. */
export const SCAN_FOLDERS = { supertool: "02-research/audits", seekr: "06-qa/scans" };

/** The task list Seekr's issues go in. */
export const QA_LIST = "QA";

// Vercel accepts request bodies up to 4.5 MB (https://vercel.com/docs/functions/limitations).
export const MAX_FILE_BYTES = 4_300_000;

const FILE_TYPES = { pdf: "application/pdf", csv: "text/csv", json: "application/json" };

/** The parts of a project the scan tools need. */
export function projectSummary(p) {
  return {
    id: p.id, name: p.name, client: p.client, kind: p.kind, status: p.status,
    website: p.website, services: p.services, platform: p.platform,
    driveFolderUrl: p.driveFolderUrl, scanNotes: p.scanNotes,
  };
}

/** One safe folder or file name: no slashes, no control characters. */
export const cleanFileName = (v, max = 180) =>
  String(v ?? "").replace(/[\\/:*?"<>|\p{Cc}]+/gu, "-").replace(/\s+/g, " ").trim().slice(0, max);

export function fileType(name) {
  return FILE_TYPES[name.split(".").pop().toLowerCase()] || "";
}

/** Where a task came from. It stops the same problem being added twice. */
export function cleanSource(s) {
  if (!s || typeof s !== "object") return null;
  const text = (v, max) => String(v ?? "").trim().slice(0, max);
  const out = { tool: text(s.tool, 20), site: text(s.site, 200), key: text(s.key, 400) };
  return out.tool && out.site && out.key ? out : null;
}

/** True when this problem is already on the list: still open, or done after the scan that found it. */
export function alreadyAdded(tasks, source, scannedAt) {
  return tasks.some((t) => t.source && t.source.tool === source.tool && t.source.site === source.site && t.source.key === source.key
    && (!t.done || !t.doneAt || !scannedAt || t.doneAt > scannedAt));
}

/** Dated project notes, newest last. inBrief means it was copied to the brief's Notes tab. */
export function cleanScanNotes(list) {
  return (Array.isArray(list) ? list : [])
    .map((n) => ({ date: String(n?.date ?? "").slice(0, 10), text: String(n?.text ?? "").trim().slice(0, 300), ...(n?.inBrief ? { inBrief: true } : {}) }))
    .filter((n) => n.date && n.text)
    .slice(-50);
}
