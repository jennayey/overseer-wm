"use client";

// The three dots on a project card: change its basic details, or delete it. The rest is on the project's own page.

import { useRef, useState } from "react";
import { EllipsisVertical, Pencil, Trash2 } from "lucide-react";
import { api } from "@overseer/dashboard-kit/api.js";
import { Field, Hint, Problem } from "@overseer/dashboard-kit/parts.js";
import { plural } from "@overseer/dashboard-kit/text.js";
import { Button } from "@overseer/ui/button";
import { ConfirmDialog } from "@overseer/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@overseer/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@overseer/ui/dropdown-menu";
import { Select } from "@overseer/ui/select";
import { toast } from "@overseer/ui/sonner";
import { useUnsavedChanges } from "@overseer/ui/unsaved-changes";
import { STATUSES, STATUS_LABELS } from "../../lib/clients.js";
import { ClientSelect, DateFields, ProjectName, ServiceFields, WebsiteField, useDashboard } from "./dashboard.js";

export function ProjectMenu({ project: p, className }) {
  const { load } = useDashboard();
  const [open, setOpen] = useState(""); // edit or delete
  const picked = useRef("");
  const button = useRef(null);
  return (
    <div className={className}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={button} type="button" variant="ghost" size="icon-xs" className="text-muted-foreground data-[state=open]:bg-accent pointer-coarse:size-9" aria-label={`More for ${p.name}`}>
            <EllipsisVertical className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        {/* The window opens once the menu is gone, so closing it brings the keyboard back to the dots. */}
        <DropdownMenuContent align="end" onCloseAutoFocus={(e) => { e.preventDefault(); button.current?.focus(); setOpen(picked.current); picked.current = ""; }}>
          <DropdownMenuItem onSelect={() => { picked.current = "edit"; }}><Pencil aria-hidden />Edit</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => { picked.current = "delete"; }}><Trash2 aria-hidden />Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {open === "edit" && <EditDetails p={p} onClose={() => setOpen("")} />}
      <DeleteProject p={p} open={open === "delete"} onOpenChange={() => setOpen("")} onDeleted={async () => { await load(); toast.success(`Deleted ${p.name}`); }} />
    </div>
  );
}

/** Asks first, then takes the project off the dashboard. Also used by the project's settings. */
export function DeleteProject({ p, open, onOpenChange, onDeleted }) {
  return (
    <ConfirmDialog open={open} onOpenChange={onOpenChange} title={`Delete ${p.name}?`} confirmLabel="Delete project"
      description="It goes away here and in Website QA and in Audits and Proposals, and it can't be brought back yet. Its Drive folder, brief and Trello cards stay as they are."
      onConfirm={async () => {
        try {
          await api(`/api/projects/${p.id}`, { method: "DELETE" });
          await onDeleted();
          onOpenChange(false);
        } catch (e) { toast.error("Not deleted", { description: e.message }); }
      }} />
  );
}

function EditDetails({ p, onClose }) {
  const { config, data, load, replaceProject } = useDashboard();
  const [start] = useState({ name: p.name, clientId: p.clientId, status: p.status, services: p.services, types: {}, platform: p.platform, website: p.website, startDate: p.startDate, dueDate: p.dueDate });
  const [f, setF] = useState(start);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const leave = useUnsavedChanges(f);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const close = () => !busy && leave(onClose);
  const client = data.clients.find((c) => c.id === f.clientId);
  const openTasks = p.total - p.done;
  const signs = f.status === "active" && client?.stage === "prospect" && (f.status !== p.status || f.clientId !== p.clientId);

  const save = async (e) => {
    e.preventDefault();
    // Only what changed, so it doesn't undo what someone else saved in the meantime.
    const changes = Object.fromEntries(Object.entries(f).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(start[k])));
    if (!Object.keys(changes).length) return onClose();
    setBusy(true); setErr("");
    try {
      replaceProject(await api(`/api/projects/${p.id}`, { method: "PATCH", body: changes }));
      // These two can change the client as well.
      if ("clientId" in changes || "status" in changes) load();
      toast.success("Project saved");
      onClose();
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-lg">
        <div className="grid gap-1">
          <DialogTitle>Edit project</DialogTitle>
          <DialogDescription>Team, owners, links and notes are in the project&rsquo;s own settings.</DialogDescription>
        </div>
        <form onSubmit={save} className="grid grid-cols-[minmax(0,1fr)] gap-4">
          {err && <Problem>{err}</Problem>}
          <ProjectName p={p} value={f.name} onChange={(v) => set("name", v)} />
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Field label="Client"><ClientSelect className="w-full" clients={data.clients} value={f.clientId} onChange={(v) => set("clientId", v)} /></Field>
            <Field label="Status">
              <Select className="w-full" value={f.status} onChange={(e) => set("status", e.target.value)}>
                {STATUSES.map((x) => <option key={x} value={x}>{STATUS_LABELS[x]}</option>)}
              </Select>
            </Field>
          </div>
          {p.clientId && f.clientId !== p.clientId && <Hint>Only Clients and Projects changes. Its Drive folder and brief tab stay where they are.</Hint>}
          {f.status === "done" && p.status !== "done" && openTasks > 0 && <Hint role="status">{plural(openTasks, "task")} {openTasks === 1 ? "isn't" : "aren't"} done yet. {openTasks === 1 ? "It stays" : "They stay"} open here and in Trello.</Hint>}
          {signs && <Hint role="status">{client.name} becomes a client, because an active project means they signed.</Hint>}
          <ServiceFields p={p} config={config} f={{ ...f, retainer: p.retainer, monthly: p.monthly }} set={set} />
          <WebsiteField label="Website (leave empty to use the client's)" value={f.website} onChange={(v) => set("website", v)} />
          <DateFields f={f} set={set} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button>
            <Button disabled={busy || !f.name.trim()}>{busy ? "Saving..." : "Save changes"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
