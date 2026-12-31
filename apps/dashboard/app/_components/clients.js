"use client";

// The client screens: the home page with client cards, one client, and the new client and import forms.

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ExternalLink, Plus } from "lucide-react";
import { ListToolbar } from "@overseer/reports/list-toolbar";
import { Badge } from "@overseer/ui/badge";
import { Button } from "@overseer/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@overseer/ui/card";
import { ConfirmDialog } from "@overseer/ui/confirm-dialog";
import { Input } from "@overseer/ui/input";
import { BarActions } from "@overseer/ui/suite-header";
import { Select } from "@overseer/ui/select";
import { Textarea } from "@overseer/ui/textarea";
import { leaveForm, useUnsavedChanges } from "@overseer/ui/unsaved-changes";
import { cn } from "@overseer/ui/utils";
import { STAGES, STATUSES, STATUS_LABELS, findClients } from "../../lib/clients.js";
import { SERVICES, hasAllServices, sortServices } from "../../lib/entry.js";
import { ProjectCard, ProjectExtras, WebsiteField, cardLink, linkClass, useDashboard } from "./dashboard.js";
import { api } from "@overseer/dashboard-kit/api.js";
import { plural } from "@overseer/dashboard-kit/text.js";
import { Chips, Field, Group, Heading, Hint, Panel, Problem } from "@overseer/dashboard-kit/parts.js";

const grid = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-3";

function StageTag({ stage }) {
  return <Badge variant={stage === "client" ? "secondary" : "outline"}>{STAGES[stage]}</Badge>;
}

// ---------- home ----------

function ClientCard({ client, active, matches }) {
  const names = matches.map((p) => p.name);
  return (
    <Link href={`/clients/${client.id}`} aria-label={`Open ${client.name}`} className={cardLink}>
      <Card className="h-full gap-2.5 py-3 shadow-none transition-colors group-hover:bg-accent/50">
        <CardHeader className="px-3.5">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="min-w-0 leading-snug wrap-anywhere">{client.name}</CardTitle>
            <StageTag stage={client.stage} />
          </div>
          <CardDescription>{active ? plural(active, "active project") : "No active projects"}</CardDescription>
          {names.length > 0 && <p className="text-sm wrap-anywhere">Matches {names.slice(0, 2).join(", ")}{names.length > 2 ? ` and ${names.length - 2} more` : ""}</p>}
        </CardHeader>
      </Card>
    </Link>
  );
}

export function ClientsPage() {
  const { config, data } = useDashboard();
  const [q, setQ] = useState("");
  const [f, setF] = useState({ stage: "", service: "", status: "", person: "" });
  const { stage, service, status, person } = f;
  // The last three look at projects, and a client shows when one project fits all of them.
  const fits = service || status || person ? (p) => (
    (!service || (service === "all" ? hasAllServices(p.services) : p.services.includes(service) || p.categories.some((c) => c.name === service)))
    && (!status || p.status === status)
    && (!person || p.team.includes(person) || p.categories.some((c) => c.owner === person))
  ) : null;
  const shown = findClients(data.clients, data.projects, { q, stage, fits });
  const text = q.trim().toLowerCase();
  const looseShown = stage ? [] : data.projects.filter((p) => !p.clientId && (!fits || fits(p)) && `${p.name} ${p.client} ${p.website}`.toLowerCase().includes(text));

  return (
    <>
      <ListToolbar search={q} onSearch={setQ} placeholder="Search client, project or website"
        filters={[
          { id: "stage", label: "Type", value: stage, any: "Clients and prospects", options: [["client", "Clients"], ["prospect", "Prospects"]] },
          { id: "status", label: "Project status", value: status, any: "Any status", options: STATUSES.map((x) => [x, STATUS_LABELS[x]]) },
          { id: "service", label: "Service", value: service, any: "Any service", options: [...sortServices([...SERVICES, ...data.projects.flatMap((p) => p.services)]).map((x) => [x, x]), ["all", "All services"]] },
          { id: "person", label: "Person", value: person, any: "Everyone", options: data.workload.map((w) => [w.name, w.name]) },
        ]}
        onFilter={(id, v) => setF((x) => ({ ...x, [id]: v }))}
        onReset={() => setF({ stage: "", service: "", status: "", person: "" })}>
        <Hint>{shown.length} shown</Hint>
      </ListToolbar>
      {shown.length ? (
        <div className={grid}>{shown.map((x) => <ClientCard key={x.client.id} {...x} />)}</div>
      ) : (
        <p className="text-sm text-muted-foreground">{data.clients.length ? "No clients match." : <>No clients yet. <Link href="/clients/new" className={linkClass}>Add one</Link>.</>}</p>
      )}
      {looseShown.length > 0 && (
        <section aria-labelledby="no-client" className="grid grid-cols-[minmax(0,1fr)] gap-4 pt-6">
          <div className="grid gap-1">
            <Heading id="no-client">No client yet</Heading>
            <Hint>These projects are from before clients. Edit one to pick its client, or delete it.</Hint>
          </div>
          <div className={grid}>{looseShown.map((p) => <ProjectCard key={p.id} p={p} general={config.general} client />)}</div>
        </section>
      )}
    </>
  );
}

// ---------- the client form ----------

const emptyContact = { name: "", role: "", email: "", phone: "" };

const DETAILS_FORM = "client-details";

function ClientForm({ start, onSave, children }) {
  const [f, setF] = useState(start);
  useUnsavedChanges(f, { id: DETAILS_FORM });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setContact = (i, k, v) => set("contacts", f.contacts.map((c, j) => (j === i ? { ...c, [k]: v } : c)));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    // The button that was clicked says what happens next.
    try { await onSave(f, e.nativeEvent.submitter?.value); } catch (e2) { setErr(e2.message); setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      {err && <Problem>{err}</Problem>}
      <Field label="Client name"><Input type="text" value={f.name} onChange={(e) => set("name", e.target.value)} required maxLength={100} autoFocus /></Field>
      {start.folderName && f.name.trim() !== start.folderName && <Hint>Their Drive folder and brief keep the name {start.folderName}.</Hint>}
      <Field label="Type">
        <Select className="w-full" value={f.stage} onChange={(e) => set("stage", e.target.value)}>
          <option value="client">Client (they signed)</option>
          <option value="prospect">Prospect (still being pitched)</option>
        </Select>
      </Field>
      <WebsiteField label="Website (optional)" value={f.website} onChange={(v) => set("website", v)} />
      <Group label="Contacts (optional, the first one fills in the brief)">
        <div className="grid justify-items-start gap-3">
          {f.contacts.map((c, i) => (
            <div key={i} className="grid w-full gap-2 sm:grid-cols-2">
              {[["name", "Name"], ["role", "Role"], ["email", "Email"], ["phone", "Phone"]].map(([k, label]) => (
                <Input key={k} type={k === "email" ? "email" : "text"} placeholder={label} aria-label={`Contact ${i + 1} ${label.toLowerCase()}`} value={c[k]} onChange={(e) => setContact(i, k, e.target.value)} />
              ))}
              <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => set("contacts", f.contacts.filter((_, j) => j !== i))}>Remove contact</Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => set("contacts", [...f.contacts, emptyContact])}>Add contact</Button>
        </div>
      </Group>
      <Field label="Notes (optional)"><Textarea className="min-h-20" value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
      <div className="flex flex-wrap items-center gap-2">{children(busy)}</div>
    </form>
  );
}

export function NewClientPage() {
  const { load, flash } = useDashboard();
  const router = useRouter();
  const name = useSearchParams().get("name") || "";
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Panel>
        <ClientForm start={{ name, stage: "client", website: "", contacts: [emptyContact], notes: "" }}
          onSave={async (f, next) => {
            const c = await api("/api/clients", { method: "POST", body: f });
            await load();
            const path = next === "project" ? "/new" : `/clients/${c.id}`;
            const added = c.folderProblem
              ? `Added ${c.name}, but their Drive folder wasn't made. ${c.folderProblem}${next === "project" ? "" : " You can try again with Create Drive folder."}`
              : `Added ${c.name} and their Drive folder.`;
            flash(next === "project" ? `${added} Now add their first project.` : added, path);
            router.push(next === "project" ? `/new?client=${c.id}` : path);
          }}>
          {(busy) => (
            <>
              <Button name="next" value="project" disabled={busy}>{busy ? "Saving..." : "Save and add first project"}</Button>
              <Button name="next" value="client" variant="outline" disabled={busy}>Save without a project</Button>
            </>
          )}
        </ClientForm>
      </Panel>
    </div>
  );
}

// ---------- one client ----------

export function ClientPage() {
  const { config, data, load, flash } = useDashboard();
  const { id } = useParams();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [making, setMaking] = useState(false);
  const [err, setErr] = useState("");
  const c = data.clients.find((x) => x.id === id);
  if (!c) return <Panel><p>That client wasn&rsquo;t found. It may have been removed.</p><Link href="/" className={linkClass}>Back to clients</Link></Panel>;
  const projects = data.projects.filter((p) => p.clientId === c.id)
    .sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || a.name.localeCompare(b.name));
  const makeFolder = async () => {
    setMaking(true); setErr(""); flash("");
    try {
      await api(`/api/clients/${c.id}/drive`, { method: "POST" });
      await load();
      flash(`${c.name}'s Drive folder is ready.`, `/clients/${c.id}`);
    } catch (e) { setErr(`The Drive folder wasn't made. ${e.message}`); }
    setMaking(false);
  };
  const remove = async () => {
    setErr("");
    try {
      await api(`/api/clients/${c.id}`, { method: "DELETE" });
      flash(`Removed ${c.name}.`, "/");
      router.push("/");
      load();
    } catch (e) { setErr(e.message); setRemoving(false); }
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <BarActions>
        <Button variant="outline" size="sm" onClick={() => leaveForm(DETAILS_FORM, () => setEditing((v) => !v))}>{editing ? "Close client details" : "Edit client details"}</Button>
        <Button asChild variant="outline" size="sm">{c.briefUrl ? <a href={c.briefUrl} target="_blank" rel="noreferrer">See client brief <ExternalLink aria-hidden /></a> : <Link href={`/clients/${c.id}/brief`}>Create client brief</Link>}</Button>
        <Button asChild variant="outline" size="sm"><Link href={`/import?client=${c.id}`}>Import project</Link></Button>
        <Button asChild variant="outline" size="sm"><Link href={`/new?client=${c.id}`}>Add project</Link></Button>
      </BarActions>
      {err && <Problem>{err}</Problem>}
      <Panel>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold tracking-tight wrap-anywhere">{c.name}</h2>
          <StageTag stage={c.stage} />
        </div>
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_minmax(0,1fr)] [&_dd]:max-sm:mb-2 [&_dt]:text-muted-foreground">
          <dt>Website</dt><dd className="wrap-anywhere">{c.website ? <a className={linkClass} href={c.website} target="_blank" rel="noreferrer">{c.website.replace(/^https?:\/\//, "")}</a> : <Hint>Not set</Hint>}</dd>
          <dt>Contacts</dt>
          <dd className="grid gap-1">
            {c.contacts.map((x, i) => (
              <span key={i} className="flex flex-wrap gap-x-3 wrap-anywhere">
                {(x.name || x.role) && <span>{[x.name, x.role].filter(Boolean).join(", ")}</span>}
                {x.email && <a className={linkClass} href={`mailto:${x.email}`}>{x.email}</a>}
                {x.phone && <span>{x.phone}</span>}
              </span>
            ))}
            {!c.contacts.length && <Hint>None yet</Hint>}
          </dd>
          <dt>Drive folder</dt><dd>{c.folderUrl ? <a className={linkClass} href={c.folderUrl} target="_blank" rel="noreferrer">Open folder</a> : <Button variant="outline" size="sm" disabled={making} onClick={makeFolder}>{making ? "Creating..." : "Create Drive folder"}</Button>}</dd>
          {c.notes && <><dt>Notes</dt><dd className="whitespace-pre-wrap">{c.notes}</dd></>}
        </dl>
        {editing && (
          <div className="border-t pt-5">
            <ClientForm start={{ name: c.name, folderName: c.folderName, stage: c.stage, website: c.website, contacts: c.contacts, notes: c.notes }}
              onSave={async ({ folderName, ...f }) => { await api(`/api/clients/${c.id}`, { method: "PATCH", body: { ...f, name: f.name.trim() === c.name ? undefined : f.name } }); await load(); setEditing(false); }}>
              {(busy) => (
                <>
                  <Button disabled={busy}>{busy ? "Saving..." : "Save client details"}</Button>
                  <Button type="button" variant="ghost" disabled={busy || projects.length > 0} onClick={() => setRemoving(true)}>Remove client</Button>
                  {projects.length > 0 && <Hint>A client with projects can&rsquo;t be removed.</Hint>}
                </>
              )}
            </ClientForm>
          </div>
        )}
        <ConfirmDialog open={removing} onOpenChange={setRemoving} title={`Remove ${c.name}?`} confirmLabel="Remove client"
          description="They won't show in Clients and Projects anymore. Nothing in Drive changes." onConfirm={remove} />
      </Panel>

      <div className="flex flex-wrap items-center gap-2 pt-2">
        <h2 className="mr-auto text-base font-semibold tracking-tight">Projects</h2>
      </div>
      {/* Equal rows, so the last card is as tall as the others even on a row of its own. */}
      <div className={cn(grid, "auto-rows-fr")}>
        {projects.map((p) => <ProjectCard key={p.id} p={p} general={config.general} />)}
        <Link href={`/new?client=${c.id}`} className={cn(cardLink, "flex min-h-24 items-center justify-center gap-1.5 border border-dashed border-input text-sm font-medium text-muted-foreground transition-colors hover:border-foreground/40 hover:bg-card hover:text-foreground")}>
          <Plus aria-hidden className="size-4" />Add project
        </Link>
      </div>
    </div>
  );
}

// ---------- import a finished project ----------

export function ImportPage() {
  const { config, data, load, flash } = useDashboard();
  const router = useRouter();
  const picked = useSearchParams().get("client");
  const c = data.clients.find((x) => x.id === picked);
  const [f, setF] = useState({ name: "", driveFolderUrl: "", website: "", services: [], retainer: false, startDate: "", dueDate: "" });
  useUnsavedChanges(f);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  if (!c) return <Panel><p>Open a client first, then click Import project.</p><Link href="/" className={linkClass}>Back to clients</Link></Panel>;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const p = await api("/api/projects", { method: "POST", body: { ...f, clientId: c.id, imported: true } });
      await load();
      flash(`Imported "${p.name}".`, `/clients/${c.id}`);
      router.push(`/clients/${c.id}`);
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-3xl">
      <Panel>
        <div className="grid gap-1">
          <span className="text-sm">For <strong className="font-medium">{c.name}</strong></span>
          <Hint>For work that already has a folder in Drive. It starts as Done, with no tasks, and nothing in Drive or Trello changes.</Hint>
        </div>
        {err && <Problem>{err}</Problem>}
        <Field label="Project name"><Input type="text" value={f.name} onChange={(e) => set("name", e.target.value)} required maxLength={100} /></Field>
        <Field label="Drive folder link"><Input type="url" value={f.driveFolderUrl} onChange={(e) => set("driveFolderUrl", e.target.value)} required placeholder="https://drive.google.com/drive/folders/..." /></Field>
        <Group label="Services (optional)"><Chips options={config.categories} value={f.services} onChange={(v) => set("services", v)} /></Group>
        <ProjectExtras f={f} set={set} />
        <WebsiteField label="Website (leave empty to use the client's)" value={f.website} onChange={(v) => set("website", v)} />
        <Button className="justify-self-start" disabled={busy || !f.name.trim() || !f.driveFolderUrl.trim()}>{busy ? "Importing..." : "Import project"}</Button>
      </Panel>
    </form>
  );
}
