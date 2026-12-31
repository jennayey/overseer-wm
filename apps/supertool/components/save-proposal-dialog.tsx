"use client"

import { useEffect, useState } from "react"
import { createDriveFolder, fetchLink, fullName, removeLink, saveLink, saveProposalFile } from "@overseer/projects/client"
import { ProjectPicker } from "@overseer/projects/project-picker"
import { useProjects } from "@overseer/projects/use-scan-project"
import { Button } from "@overseer/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@overseer/ui/dialog"
import { toast } from "@overseer/ui/sonner"
import { useUnsavedChanges } from "@overseer/ui/unsaved-changes"

const message = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong.")

/**
 * Saves the proposal's PDF to Google Drive. A proposal shares its audit's project. One without an
 * audit keeps its own, under its own id.
 */
export function SaveProposalDialog({ open, onClose, proposalId, auditId, partner, flush }: { open: boolean; onClose: () => void; proposalId: string; auditId: string | null; partner: string; flush: () => Promise<void> }) {
  const linkId = auditId ?? proposalId
  const { projects, error: loadError, update } = useProjects(open)
  /** Null until it is known which project the proposal belongs to. */
  const [linked, setLinked] = useState<string | null>(null)
  const [picked, setPicked] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    let gone = false
    fetchLink("supertool", linkId, "").then(
      ({ link }) => {
        if (gone) return
        setError("")
        setLinked(link?.projectId ?? "")
        setPicked(link?.projectId ?? "")
      },
      (err) => !gone && setError(message(err)),
    )
    return () => {
      gone = true
    }
  }, [open, linkId])

  const leave = useUnsavedChanges(open ? picked : "", { saved: open ? (linked ?? "") : "" })
  const close = () =>
    leave(() => {
      setPicked(linked ?? "")
      onClose()
    })

  const project = projects?.find((p) => p.id === picked)
  const ready = linked !== null && projects !== null
  // Its project was removed from the dashboard, so another one has to be picked.
  const missing = ready && !!picked && !project

  async function save() {
    setBusy(true)
    setError("")
    try {
      await flush()
      if (picked !== linked) {
        await (project ? saveLink("supertool", linkId, project) : removeLink("supertool", linkId))
        setLinked(picked)
      }
      if (project && !project.driveFolderUrl) update(project.id, { driveFolderUrl: (await createDriveFolder(project.id)).driveFolderUrl })
      const { folderUrl } = await saveProposalFile({ proposalId, projectId: picked, partner })
      toast.success("Proposal saved to Drive", { action: { label: "Open folder", onClick: () => window.open(folderUrl, "_blank", "noopener") } })
      onClose()
    } catch (err) {
      setError(message(err))
    }
    setBusy(false)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && close()}>
      <DialogContent>
        <div className="grid gap-1">
          <DialogTitle>Save to Drive</DialogTitle>
          <DialogDescription>Saves the proposal as a PDF. Older versions in Drive are kept.</DialogDescription>
        </div>
        {ready ? (
          <div className="grid justify-items-start gap-2 text-sm">
            <ProjectPicker projects={projects} value={picked} onChange={setPicked} none="Not connected" placeholder="Connect to project" />
            <p className="text-muted-foreground wrap-anywhere">
              {missing
                ? "The project it was connected to is no longer in Clients and Projects. Pick another one, or Not connected."
                : project
                  ? `Goes in the Proposals folder of ${fullName(project)}.${project.driveFolderUrl ? "" : " The project's Drive folder is made first."}`
                  : `Not connected to a project, so it goes in _outreach, under ${partner || "No partner"} and this month.`}
            </p>
            {auditId && picked !== linked && <p className="text-muted-foreground">This also changes the project of its audit.</p>}
          </div>
        ) : (
          !error && !loadError && <p className="text-sm text-muted-foreground">Loading projects</p>
        )}
        {(error || loadError) && (
          <p role="alert" className="text-sm text-destructive">
            {error || loadError}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button type="button" onClick={save} disabled={!ready || missing || busy}>
            {busy ? "Saving" : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
