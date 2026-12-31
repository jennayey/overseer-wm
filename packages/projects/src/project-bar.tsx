"use client"

import type { ReactNode } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@overseer/ui/button"
import { projectPage } from "./client.ts"
import { ProjectPicker } from "./project-picker.tsx"
import type { ScanProject } from "./use-scan-project.ts"

const link = "font-medium underline underline-offset-4"

/** The line on a report that says which project it belongs to and where its files are. */
export function ProjectBar({ scan, canSave }: { scan: ScanProject; canSave: boolean }) {
  const { linked, project, job } = scan
  if (!scan.ready && !scan.error) return null
  const saving = job?.status === "saving"
  // It connects, moves to another project and disconnects.
  const picker = scan.ready && scan.projects && (
    <ProjectPicker
      projects={scan.projects}
      value={linked?.id ?? ""}
      placeholder={linked ? linked.name : "Connect to project"}
      none="Not connected"
      onChange={(id) => void (id ? scan.connect(id) : linked && scan.disconnect())}
    />
  )
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        {linked ? (
          <>
            <span>{project?.status === "prospect" ? "Prospect" : "Project"}:</span>
            {picker || <span className="font-medium">{linked.name}</span>}
            <a href={projectPage(linked.id)} className={link}>
              Open in Clients and Projects
            </a>
            {saving ? (
              <span role="status" className="flex items-center gap-1.5 text-muted-foreground">
                <Loader2 aria-hidden className="size-4 animate-spin" />
                {job.text}
              </span>
            ) : (
              <>
                {scan.folderUrl && (
                  <a href={scan.folderUrl} target="_blank" rel="noreferrer" className={link}>
                    Files in Drive
                  </a>
                )}
                {project && canSave && (
                  <Button type="button" variant="outline" size="sm" disabled={scan.busy} onClick={scan.save}>
                    {!project.driveFolderUrl ? "Create Drive folder and save files" : scan.folderUrl ? "Save again" : "Save files to Drive"}
                  </Button>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <span className="text-muted-foreground">Not connected to a project</span>
            {picker}
          </>
        )}
      </div>
      {linked && project && !project.driveFolderUrl && <p className="text-sm text-muted-foreground">This project has no Drive folder yet, so the files aren&rsquo;t saved.</p>}
      {job?.status === "error" && <p role="alert" className="text-sm text-destructive">{job.text}</p>}
      {scan.error && <p role="alert" className="text-sm text-destructive">{scan.error}</p>}
    </div>
  )
}

/** A question with its buttons, above the report. */
export function Banner({ title, children, actions }: { title: string; children?: ReactNode; actions: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg border bg-card px-4 py-3 text-sm">
      <div className="min-w-0 flex-1 basis-72">
        <p className="font-medium wrap-anywhere">{title}</p>
        {children && <div className="text-muted-foreground wrap-anywhere">{children}</div>}
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </section>
  )
}
