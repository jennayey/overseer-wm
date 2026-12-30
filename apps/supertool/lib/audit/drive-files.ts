import { folderName, type ScanFile } from "@overseer/projects/save-files"
import { toCsv } from "@overseer/reports/export"
import { fetchFile } from "@overseer/supertool-kit/client.ts"
import type { Audit } from "../server/store.ts"
import { auditJson, projectName, reportRows } from "./project-files.ts"

/** The files saved to a project's Drive folder, and the name of their folder. */
export function driveFiles(audit: Audit): { folder: string; files: ScanFile[] } {
  const name = projectName(audit)
  return {
    folder: folderName(audit.url, (audit.audit?.results.length ?? 0) > 1 ? "full" : "single"),
    files: [
      { name: `${name}.pdf`, make: async () => (await fetchFile(`/api/audits/${audit.id}/pdf`)).blob },
      { name: `${name}.csv`, make: () => new Blob([toCsv(reportRows(audit))], { type: "text/csv" }) },
      { name: `${name}.json`, make: () => new Blob([JSON.stringify(auditJson(audit), null, 2)], { type: "application/json" }) },
    ],
  }
}
