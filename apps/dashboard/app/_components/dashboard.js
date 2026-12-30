"use client";

import { Fragment, createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useParams, useRouter, useSearchParams } from "next/navigation";
import { ListToolbar } from "@overseer/reports/list-toolbar";
import { GlobalSettings } from "@overseer/settings/api-keys";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Badge } from "@overseer/ui/badge";
import { Button } from "@overseer/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@overseer/ui/card";
import { Checkbox } from "@overseer/ui/checkbox";
import { ConfirmDialog } from "@overseer/ui/confirm-dialog";
import { Input } from "@overseer/ui/input";
import { PageTitle } from "@overseer/ui/page-title";
import { Progress } from "@overseer/ui/progress";
import { Select } from "@overseer/ui/select";
import { SettingsTabs } from "@overseer/ui/settings-tabs";
import { SuiteHeader } from "@overseer/ui/suite-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table";
import { Textarea } from "@overseer/ui/textarea";
import { cn } from "@overseer/ui/utils";
import { draftChanges, fromDraft, missingItems, newList, newPart, newRow, toDraft } from "../../lib/checklists.js";
import { clientList } from "../../lib/brief.js";
import { PROJECT_FOLDERS } from "../../config/drive-folders.js";
import { PLATFORMS, SERVICES, hasAllServices, servicesLabel, sortServices, toWebsite } from "../../lib/entry.js";
import { Check, Chips, Field, Group, Heading, Hint, Note, Panel, Problem } from "./parts.js";

const TRELLO_BATCH = 20;
// Served under /dashboard on the Overseer domain. <Link> adds it; fetch() does not.
const BASE_PATH = "/dashboard";

export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`${BASE_PATH}${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// Flattens the server's settings into what the screens use.
function toConfig(d) {
  const lists = d.settings.lists;
  return {
    board: d.board,
    settings: d.settings,
    team: d.settings.team,
    general: lists[0]?.name || "General",
    categories: lists.slice(1).map((l) => l.name),
    checklists: Object.fromEntries(lists.map((l) => [l.name, l.tasks])),
    // Lists with types (e.g. Design: Website, Web app, Mobile app).
    types: Object.fromEntries(lists.filter((l) => l.types?.length).map((l) => [l.name, l.types])),
  };
}

// Steps for a list, or for one of its types when it has them.
function stepsFor(config, list, type) {
  const types = config.types[list];
  if (types) return toText((types.find((t) => t.name === type) || types[0]).tasks);
  return toText(config.checklists[list]);
}

function TypePicker({ config, list, value, onChange }) {
  const types = config.types[list];
  if (!types) return null;
  return (
    <Field label={<>{list} type (loads that type's steps)</>}><Select className="w-full" value={value || types[0].name} onChange={(e) => onChange(e.target.value)} aria-label={`${list} type`}>
        {types.map((t) => <option key={t.name} value={t.name}>{t.name} ({t.tasks.length} steps)</option>)}
      </Select>
    </Field>
  );
}

const toText = (a) => (a || []).join("\n");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const countLines = (t) => String(t || "").split("\n").filter((x) => x.trim()).length;

// ---------- small pieces ----------

const linkClass = "underline underline-offset-4 hover:text-foreground";

function StatusPill({ status }) {
  return <Badge variant={status === "done" ? "default" : status === "on hold" ? "outline" : "secondary"}>{status}</Badge>;
}

const KINDS = { project: "Project", prospect: "Prospect" };
function KindTag({ kind }) {
  return <Badge variant={kind === "prospect" ? "outline" : "secondary"}>{KINDS[kind]}</Badge>;
}

function ServiceTag({ services }) {
  const label = servicesLabel(services);
  return label ? <Badge variant="secondary">{label}</Badge> : null;
}

// What the site is built on, only when Website is one of the services.
function PlatformTag({ p }) {
  return p.platform && p.services.includes("Website") ? <Badge variant="outline">{p.platform}</Badge> : null;
}

function PlatformField({ value, onChange }) {
  return (
    <Field label="Website platform (what you're building on, not their current site)">
      <Select className="w-full" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Not set</option>
        {PLATFORMS.map((x) => <option key={x} value={x}>{x}</option>)}
      </Select>
    </Field>
  );
}

const WEBSITE_PROBLEM = "Enter a web address, such as example.com.";

// Takes only a web address. https:// is added when it's left out.
function WebsiteField({ label, value, onChange }) {
  const ref = useRef(null);
  const [bad, setBad] = useState(false);
  // Blocks the form from being sent while the address is wrong.
  useEffect(() => { ref.current?.setCustomValidity(toWebsite(value) === null ? WEBSITE_PROBLEM : ""); }, [value]);
  const leave = () => { const url = toWebsite(value); setBad(url === null); if (url !== null) onChange(url); };
  return (
    <Field label={label}>
      <Input ref={ref} type="text" inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="example.com" value={value} aria-invalid={bad}
        onChange={(e) => { onChange(e.target.value); setBad(false); }} onBlur={leave} />
      {bad && <span role="alert" className="text-sm font-medium">{WEBSITE_PROBLEM}</span>}
    </Field>
  );
}

function LinksEditor({ links, onChange }) {
  const set = (i, k, v) => onChange(links.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  return (
    <div className="grid justify-items-start gap-2">
      {links.map((l, i) => (
        <div className="flex w-full flex-wrap items-center gap-2" key={i}>
          <Input type="text" className="min-w-36 flex-1" placeholder="Label (e.g. Figma, Staging site)" value={l.label} onChange={(e) => set(i, "label", e.target.value)} />
          <Input type="url" className="min-w-52 flex-2" placeholder="https://" value={l.url} onChange={(e) => set(i, "url", e.target.value)} />
          <Button type="button" variant="outline" size="sm" onClick={() => onChange(links.filter((_, j) => j !== i))}>Remove</Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...links, { label: "", url: "" }])}>Add link</Button>
    </div>
  );
}

// ---------- project card ----------

function ProjectCard({ p, general }) {
  const services = p.categories.filter((c) => c.name !== general);
  return (
    <Link href={`/projects/${p.id}`} aria-label={`Open ${p.name}`} className="group rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <Card className="h-full gap-4 py-5 shadow-none transition-colors group-hover:bg-accent/50">
        <CardHeader className="px-5">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="min-w-0 leading-snug wrap-anywhere">{p.name}</CardTitle>
            <span className="flex max-w-3/5 flex-wrap justify-end gap-1.5">
              {p.status !== "active" && <StatusPill status={p.status} />}
              <KindTag kind={p.kind} />
              <ServiceTag services={p.services} />
              <PlatformTag p={p} />
            </span>
          </div>
          <CardDescription>{p.client || "No client set"}</CardDescription>
        </CardHeader>
        <CardContent className="mt-auto flex flex-wrap gap-1.5 px-5">
          {services.length ? services.map((c) => <Badge key={c.name} variant="secondary">{c.name}</Badge>) : <Hint>General only</Hint>}
        </CardContent>
      </Card>
    </Link>
  );
}

// ---------- project view ----------

function TaskRow({ task, busy, onToggle, onTrello, onDelete, onRename }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [name, setName] = useState(task.name);
  const save = () => { setEditing(false); if (name.trim() && name.trim() !== task.name) onRename(name.trim()); else setName(task.name); };
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b py-2 last:border-b-0">
      <Checkbox checked={task.done} disabled={busy} onCheckedChange={(v) => onToggle(v === true)} aria-label={`Mark "${task.name}" ${task.done ? "not done" : "done"}`} />
      {editing ? (
        <Input type="text" className="h-8 min-w-48 flex-1" value={name} autoFocus aria-label="Task name" onChange={(e) => setName(e.target.value)} onBlur={save}
          onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") { setName(task.name); setEditing(false); } }} />
      ) : (
        <span className={cn("min-w-48 flex-1 text-sm wrap-anywhere", task.done && "text-muted-foreground line-through")} onDoubleClick={() => setEditing(true)} title="Double-click to rename">{task.name}</span>
      )}
      <span className="flex flex-wrap items-center gap-1">
        {task.link && <a className={cn("px-3 text-sm text-muted-foreground", linkClass)} href={task.link} target="_blank" rel="noreferrer">Seekr report</a>}
        {task.trello ? (
          <a className={cn("px-3 text-sm text-muted-foreground", linkClass)} href={task.trello.url || undefined} target="_blank" rel="noreferrer">
            {task.trello.state === "missing" ? "Archived in Trello" : `In Trello${task.trello.state === "open" && task.trello.list ? `: ${task.trello.list}` : ""}`}
          </a>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onTrello}>Add to Trello</Button>
        )}
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setEditing(true)} aria-label={`Rename "${task.name}"`}>Edit</Button>
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setConfirming(true)} aria-label={`Delete "${task.name}"`}>Delete</Button>
      </span>
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} title={`Delete "${task.name}"?`} confirmLabel="Delete"
        description={task.trello ? "Its Trello card is deleted too. This can't be undone." : "This can't be undone."}
        onConfirm={async () => { await onDelete(); setConfirming(false); }} />
    </li>
  );
}

const SYNC_KEY = "dashboard-add-to-trello";
function readSync() {
  try { return localStorage.getItem(SYNC_KEY) !== "no"; } catch { return true; }
}

function AddTask({ onAdd, disabled }) {
  const [v, setV] = useState("");
  const [sync, setSync] = useState(true);
  useEffect(() => { setSync(readSync()); }, []);
  const toggleSync = (on) => { setSync(on); try { localStorage.setItem(SYNC_KEY, on ? "yes" : "no"); } catch {} };
  const submit = (e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim(), sync); setV(""); } };
  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={submit}>
      <Input type="text" className="min-w-48 flex-1" aria-label="Add a task" placeholder="Add a task" value={v} onChange={(e) => setV(e.target.value)} />
      <Check checked={sync} onChange={(on) => toggleSync(on)}>Also add to Trello</Check>
      <Button size="sm" disabled={disabled || !v.trim()}>{disabled ? "Adding..." : "Add task"}</Button>
    </form>
  );
}

function RemoveList({ list, tasks, inLibrary, busy, onRemove }) {
  const [open, setOpen] = useState(false);
  const cards = tasks.filter((t) => t.trello).length;
  const what = tasks.length
    ? `Its ${plural(tasks.length, "task")} and their ticks are deleted from this project${cards ? `, and ${plural(cards, "Trello card")} ${cards > 1 ? "are" : "is"} deleted too` : ""}. This can't be undone.`
    : "It has no tasks.";
  return (
    <>
      <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setOpen(true)} aria-label={`Remove the ${list} list`}>{busy ? "Removing..." : "Remove list"}</Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} title={`Remove the ${list} list from this project?`} confirmLabel="Remove list"
        description={`${what}${inLibrary ? " Adding the list again brings in the latest version from Settings." : ""}`}
        onConfirm={async () => { await onRemove(); setOpen(false); }} />
    </>
  );
}

function ProjectView({ project: p, config, onBack, onChange, onLibrary }) {
  const [busy, setBusy] = useState({}); // taskId or key -> true
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(false);
  const [client, setClient] = useState("");

  const run = async (key, fn) => {
    setBusy((b) => ({ ...b, [key]: true })); setErr("");
    try { onChange(await fn()); } catch (e) { setErr(e.message); } finally { setBusy((b) => { const n = { ...b }; delete n[key]; return n; }); }
  };
  const base = `/api/projects/${p.id}`;
  const toggle = (t, done) => run(t.id, () => api(`${base}/tasks/${t.id}`, { method: "PATCH", body: { done } }));
  const rename = (t, name) => run(t.id, () => api(`${base}/tasks/${t.id}`, { method: "PATCH", body: { name } }));
  const remove = (t) => run(t.id, () => api(`${base}/tasks/${t.id}`, { method: "DELETE" }));
  const addTask = (category, name, trello) => run(`add-${category}`, () => api(`${base}/tasks`, { method: "POST", body: { category, name, trello } }));
  const sendToTrello = (key, ids) => run(key, async () => {
    let last = p;
    for (let i = 0; i < ids.length; i += TRELLO_BATCH) {
      last = await api(`${base}/trello`, { method: "POST", body: { taskIds: ids.slice(i, i + TRELLO_BATCH) } });
    }
    return last;
  });
  const removeList = (name) => run(`remove-${name}`, async () => {
    const r = await api(`${base}/lists/remove`, { method: "POST", body: { name } });
    if (r.error) setErr(r.error);
    return r.project;
  });
  const makeDrive = () => run("drive", () => api(`${base}/drive`, { method: "POST", body: { client } }));

  const addToBrief = (n) => run("briefNote", () => api(`${base}/brief/notes`, { method: "POST", body: { date: n.date, text: n.text } }));

  const convert = () => run("convert", async () => {
    const r = await api(base, { method: "PATCH", body: { kind: "project" } });
    setInfo(`"${p.name}" is now a project. Its tasks, links and Drive folder stay the same.${p.clientFolderUrl ? " The client's folder is with your signed clients in Drive." : ""}`);
    return r;
  });

  const unusedCats = config.categories.filter((c) => !p.categories.some((x) => x.name === c));
  const [info, setInfo] = useState("");
  const saveToLibrary = (c, tasks) => run(`lib-${c.name}`, async () => {
    const r = await api("/api/library", { method: "POST", body: { name: c.name, type: c.type, tasks: tasks.map((t) => t.name) } });
    setInfo(r.replaced ? `Updated "${c.name}${c.type ? ` (${c.type})` : ""}" in the library with these ${tasks.length} tasks.` : `Saved "${c.name}" to the library. It can now be picked for new projects.`);
    onLibrary();
    return p;
  });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={onBack}>Back to projects</Button>
        <Button asChild variant="outline" size="sm" className="ml-auto">
          {p.briefUrl ? <a href={p.briefUrl} target="_blank" rel="noreferrer">Open brief</a> : <Link href={`/projects/${p.id}/brief`}>Create project brief</Link>}
        </Button>
      </div>
      {err && <Problem>{err}</Problem>}
      {info && <Note>{info}</Note>}

      <Panel>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold tracking-tight wrap-anywhere">{p.name}</h2>
          <KindTag kind={p.kind} />
          <ServiceTag services={p.services} />
          <PlatformTag p={p} />
          <StatusPill status={p.status} />
          {p.kind === "prospect" && (
            <Button size="sm" className="ml-auto" onClick={convert} disabled={busy.convert}>{busy.convert ? "Converting..." : "Convert to project"}</Button>
          )}
        </div>
        <div className="grid gap-2">
          <div className="flex justify-between gap-2 text-sm"><span className="font-medium">Overall</span><Hint>{p.done}/{p.total} tasks, {p.percent}%</Hint></div>
          <Progress value={p.percent} aria-label="Overall progress" />
        </div>
        <dl className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-[max-content_minmax(0,1fr)] [&_dd]:max-sm:mb-2 [&_dt]:text-muted-foreground">
          <dt>Client</dt><dd>{p.client || <Hint>Not set</Hint>}</dd>
          <dt>Website</dt><dd className="wrap-anywhere">{p.website ? <a className={linkClass} href={p.website} target="_blank" rel="noreferrer">{p.website.replace(/^https?:\/\//, "")}</a> : <Hint>Not set</Hint>}</dd>
          <dt>Team</dt><dd>{p.team.length ? p.team.join(", ") : <Hint>No one assigned</Hint>}</dd>
          {p.categories.map((c) => (
            <Fragment key={c.name}>
              <dt>{c.name === config.general ? "Project lead" : `${c.name} owner`}</dt>
              <dd>{c.owner || <Hint>Unassigned</Hint>}</dd>
            </Fragment>
          ))}
          <dt>Links</dt>
          <dd className="flex flex-wrap gap-x-4 gap-y-1 [&_a]:underline [&_a]:underline-offset-4">
            {p.driveFolderUrl ? <a href={p.driveFolderUrl} target="_blank" rel="noreferrer">Drive folder</a> : <Hint>No Drive folder yet</Hint>}
            {p.briefUrl ? <a href={p.briefUrl} target="_blank" rel="noreferrer">Project brief</a> : <Hint>No brief yet</Hint>}
            {config.board?.url && <a href={config.board.url} target="_blank" rel="noreferrer">Trello board</a>}
            {p.links.map((l, i) => <a key={i} href={l.url} target="_blank" rel="noreferrer">{l.label}</a>)}
          </dd>
          {p.notes && (<><dt>Notes</dt><dd className="whitespace-pre-wrap">{p.notes}</dd></>)}
          {p.scanNotes?.length > 0 && (<><dt>Notes from scans</dt><dd className="grid justify-items-start gap-1">{p.scanNotes.map((n, i) => (
            <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{n.date}: {n.text}</span>
              {p.briefDocId && (n.inBrief ? <Hint>In the brief</Hint> : (
                <Button variant="outline" size="sm" disabled={busy.briefNote} onClick={() => addToBrief(n)}>{busy.briefNote ? "Adding..." : "Add to brief"}</Button>
              ))}
            </div>
          ))}</dd></>)}
        </dl>
        <Button variant="outline" className="justify-self-start" onClick={() => setEditing((v) => !v)}>{editing ? "Close project settings" : "Edit project settings"}</Button>
        {editing && <EditProject p={p} config={config} onSaved={(x) => { setEditing(false); onChange(x); }} />}

        {!p.driveFolderUrl && (
          <Panel inset>
            <Heading>Create the Google Drive folder</Heading>
            <FolderPlace kind={p.kind} client={p.client || client} />
            {!p.client && <ClientField label="Client (required for the Drive folder)" value={client} onChange={setClient} />}
            <Button className="justify-self-start" onClick={makeDrive} disabled={busy.drive || !(p.client || client.trim())}>{busy.drive ? "Creating..." : "Create Drive folder"}</Button>
          </Panel>
        )}
      </Panel>

      {p.categories.map((c) => {
        const tasks = p.tasks.filter((t) => t.category === c.name);
        const notSent = tasks.filter((t) => !t.trello);
        const key = `trello-${c.name}`;
        return (
          <Panel key={c.name}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Heading>{c.name}{c.type ? `: ${c.type}` : ""} {c.owner && <Hint>({c.owner})</Hint>}</Heading>
              <Hint>{c.done}/{c.total}, {c.percent}%</Hint>
            </div>
            <Progress value={c.percent} aria-label="Tasks done" />
            <div className="flex flex-wrap items-center gap-2 empty:hidden">
              {notSent.length > 1 && (
                <Button variant="outline" size="sm" disabled={busy[key]} onClick={() => sendToTrello(key, notSent.map((t) => t.id))}>
                  {busy[key] ? "Adding..." : `Add all ${notSent.length} to Trello`}
                </Button>
              )}
              {c.name !== config.general && tasks.length > 0 && (
                <Button variant="ghost" size="sm" disabled={busy[`lib-${c.name}`]} onClick={() => saveToLibrary(c, tasks)}
                  title={config.checklists[c.name] ? "Replace the library version of this list with these tasks" : "Make this list available for future projects"}>
                  {busy[`lib-${c.name}`] ? "Saving..." : config.checklists[c.name] ? "Update library list" : "Save to library"}
                </Button>
              )}
              {c.name !== config.general && (
                <RemoveList list={c.name} tasks={tasks} inLibrary={config.categories.includes(c.name)} busy={busy[`remove-${c.name}`]} onRemove={() => removeList(c.name)} />
              )}
            </div>
            <ul>
              {tasks.map((t) => (
                <TaskRow key={t.id} task={t} busy={busy[t.id] || busy[key]}
                  onToggle={(d) => toggle(t, d)} onRename={(n) => rename(t, n)} onDelete={() => remove(t)}
                  onTrello={() => sendToTrello(t.id, [t.id])} />
              ))}
              {!tasks.length && <li className="text-sm text-muted-foreground">No tasks yet.</li>}
            </ul>
            <AddTask disabled={busy[`add-${c.name}`]} onAdd={(name, trello) => addTask(c.name, name, trello)} />
          </Panel>
        );
      })}

      <AddList config={config} unused={unusedCats} busy={busy.list}
        onAdd={(body, save) => run("list", async () => {
          // Add the tasks first, then send them to Trello in small batches.
          let r = await api(`${base}/tasks`, { method: "POST", body: { ...body, trello: false } });
          if (body.trello) {
            const before = new Set(p.tasks.map((t) => t.id));
            const ids = r.tasks.filter((t) => !before.has(t.id)).map((t) => t.id);
            for (let i = 0; i < ids.length; i += TRELLO_BATCH) {
              r = await api(`${base}/trello`, { method: "POST", body: { taskIds: ids.slice(i, i + TRELLO_BATCH) } });
            }
          }
          if (save) {
            await api("/api/library", { method: "POST", body: { name: body.category, tasks: body.names } });
            setInfo(`Added "${body.category}" and saved it to the library.`);
            onLibrary();
          }
          return r;
        })} />
      <p className="text-sm text-muted-foreground">Tick a task to mark it done. "Add to Trello" puts it in the {config.board?.list || "Backlog"} list as "{p.name} - Category | Task". Ticking a task that's on Trello also completes the card.</p>
    </div>
  );
}

// Adds a list to an existing project: a library list (steps prefilled, editable) or a brand new custom one.
const CUSTOM = "__custom__";
function AddList({ config, unused, busy, onAdd }) {
  const [pick, setPick] = useState("");
  const [name, setName] = useState("");
  const [steps, setSteps] = useState("");
  const [type, setType] = useState("");
  const [save, setSave] = useState(true);
  const [trello, setTrello] = useState(true);
  useEffect(() => { setTrello(readSync()); }, []);
  const choose = (v) => {
    const t = config.types[v]?.[0]?.name || "";
    setPick(v); setName(""); setType(t); setSteps(v && v !== CUSTOM ? stepsFor(config, v, t) : "");
  };
  const chooseType = (t) => { setType(t); setSteps(stepsFor(config, pick, t)); };
  const isCustom = pick === CUSTOM;
  const category = isCustom ? name.trim() : pick;
  const submit = (e) => {
    e.preventDefault();
    if (!category || !countLines(steps)) return;
    onAdd({ category, names: steps, trello, type: isCustom ? "" : type }, isCustom && save);
    setPick(""); setName(""); setSteps(""); setType("");
  };
  return (
    <form onSubmit={submit}>
      <Panel>
        <Heading>Add a list to this project</Heading>
        <Field label="List"><Select className="w-full" value={pick} onChange={(e) => choose(e.target.value)}>
            <option value="">Pick a list</option>
            {unused.length > 0 && <optgroup label="From the library">{unused.map((c) => <option key={c} value={c}>{c}</option>)}</optgroup>}
            <option value={CUSTOM}>New custom list...</option>
          </Select>
        </Field>
        {pick && (
          <>
            {isCustom && (
              <Field label="List name"><Input type="text" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="e.g. Launch, Content, Maintenance" />
              </Field>
            )}
            {!isCustom && <TypePicker config={config} list={pick} value={type} onChange={chooseType} />}
            <Field label={<>Steps (one task per line{isCustom ? "" : ", edit for this project"})</>}><Textarea className="min-h-36" value={steps} onChange={(e) => setSteps(e.target.value)} />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              {isCustom && (
                <Check checked={save} onChange={(on) => setSave(on)}>Save to library for future projects</Check>
              )}
              <Check checked={trello} onChange={(on) => setTrello(on)}>Also add these tasks to Trello</Check>
            </div>
            <Button className="justify-self-start" disabled={busy || !category || !countLines(steps)}>{busy ? "Adding..." : `Add list (${countLines(steps)} tasks)`}</Button>
          </>
        )}
  </Panel>
    </form>
  );
}

function EditProject({ p, config, onSaved }) {
  const teamOptions = useMemo(() => [...new Set([...config.team, ...p.team])], [config.team, p.team]);
  const [f, setF] = useState({
    kind: p.kind, services: p.services, types: {}, platform: p.platform, client: p.client, website: p.website, status: p.status, team: p.team, notes: p.notes,
    briefUrl: p.briefUrl, driveFolderUrl: p.driveFolderUrl,
    owners: Object.fromEntries(p.categories.map((c) => [c.name, c.owner || ""])),
    links: p.links.length ? p.links : [],
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const hasList = (s) => p.categories.some((c) => c.name.toLowerCase() === s.toLowerCase());
  const newLists = f.services.filter((s) => !p.services.includes(s) && !hasList(s) && config.categories.includes(s));
  const keptLists = p.services.filter((s) => !f.services.includes(s) && hasList(s));

  const save = async () => {
    setBusy(true); setErr("");
    try {
      onSaved(await api(`/api/projects/${p.id}`, { method: "PATCH", body: { ...f, links: f.links.filter((l) => l.url.trim()) } }));
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="grid gap-4 border-t pt-5">
      {err && <Problem>{err}</Problem>}
      <Field label="Type"><Select className="w-full" value={f.kind} onChange={(e) => set("kind", e.target.value)}>
          {Object.entries(KINDS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </Select>
      </Field>
      <Group label="Services (a new one adds its task list)">
        <Chips options={[...new Set([...config.categories, ...p.services])]} value={f.services} onChange={(v) => set("services", v)} />
        {newLists.map((s) => <TypePicker key={s} config={config} list={s} value={f.types[s] || config.types[s]?.[0]?.name} onChange={(t) => set("types", { ...f.types, [s]: t })} />)}
        {newLists.length > 0 && <Hint>Saving adds {newLists.map((s) => { const n = countLines(stepsFor(config, s, f.types[s])); return `${s} (${n} task${n === 1 ? "" : "s"})`; }).join(", ")}. Nothing goes to Trello.</Hint>}
        {keptLists.length > 0 && <Hint>The {keptLists.join(" and ")} {keptLists.length > 1 ? "lists and their" : "list and its"} tasks stay on this {p.kind}. Only the tag changes.</Hint>}
      </Group>
      {f.services.includes("Website") && <PlatformField value={f.platform} onChange={(v) => set("platform", v)} />}
      <ClientField label="Client" value={f.client} onChange={(v) => set("client", v)} />
      <WebsiteField label="Website" value={f.website} onChange={(v) => set("website", v)} />
      <Field label="Status"><Select className="w-full" value={f.status} onChange={(e) => set("status", e.target.value)}>
          <option value="active">active</option><option value="on hold">on hold</option><option value="done">done</option>
        </Select>
      </Field>
      <Group label="Team"><Chips options={teamOptions} value={f.team} onChange={(v) => set("team", v)} /></Group>
      {p.categories.map((c) => (
        <Field key={c.name} label={c.name === config.general ? "Project lead (General)" : `${c.name} owner`}>
          <Select className="w-full" value={f.owners[c.name]} onChange={(e) => set("owners", { ...f.owners, [c.name]: e.target.value })}>
            <option value="">Unassigned</option>
            {teamOptions.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
        </Field>
      ))}
      <Field label="Project brief (Google Doc link)"><Input type="url" value={f.briefUrl} onChange={(e) => set("briefUrl", e.target.value)} placeholder="https://docs.google.com/..." /></Field>
      <Field label="Drive folder link"><Input type="url" value={f.driveFolderUrl} onChange={(e) => set("driveFolderUrl", e.target.value)} placeholder="https://drive.google.com/..." /></Field>
      <Group label="Other links (logins doc, Figma, staging, GHL sub-account...)"><LinksEditor links={f.links} onChange={(v) => set("links", v)} /></Group>
      <Field label="Notes"><Textarea className="min-h-20" value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
      <Button className="justify-self-start" onClick={save} disabled={busy}>{busy ? "Saving..." : "Save project settings"}</Button>
    </div>
  );
}

// Suggests the clients the dashboard knows, so one client doesn't end up with two folders.
function ClientField({ label, value, onChange, required }) {
  const { data } = useDashboard();
  const id = useId();
  return (
    <Field label={label}>
      <Input type="text" value={value} onChange={(e) => onChange(e.target.value)} required={required} maxLength={100} list={id} autoComplete="off" />
      <datalist id={id}>{clientList(data.projects).map((c) => <option key={c.name} value={c.name} />)}</datalist>
    </Field>
  );
}

function FolderPlace({ kind, client }) {
  const { data } = useDashboard();
  const same = (name) => name.trim().toLowerCase() === client.trim().toLowerCase();
  const signed = kind === "project" || data.projects.some((p) => p.kind === "project" && same(p.client));
  return <Hint>It goes in {signed ? "" : "_prospects / "}{client.trim() || "the client\u2019s folder"}, in its own folder with the usual folders inside.</Hint>;
}

// ---------- new project ----------

// Asked before the form: is this a signed client, or a company still being pitched?
function PickKind({ onPick }) {
  const options = [
    ["project", "A signed client. You're building or looking after their site."],
    ["prospect", "A company you're still pitching to. You can convert it to a project when they sign."],
  ];
  return (
    <div role="group" aria-labelledby="pick-kind" className="mx-auto grid w-full max-w-3xl gap-4">
      <Heading id="pick-kind">Is this a project or a prospect?</Heading>
      <div className="grid gap-4">
        {options.map(([kind, text]) => (
          <button key={kind} type="button" onClick={() => onPick(kind)}
            className="grid content-start gap-1 rounded-xl border bg-card p-5 text-left outline-none transition-colors hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <span className="font-semibold">{KINDS[kind]}</span>
            <span className="text-sm text-muted-foreground">{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function NewProject({ config, onCreated }) {
  const [kind, setKind] = useState("");
  const [f, setF] = useState({ name: "", client: "", website: "", platform: "", categories: [], team: [], owners: {}, briefUrl: "", createDrive: true, links: [] });
  // Custom lists made just for this project: { key, name, tasks, save }
  const [custom, setCustom] = useState([]);
  const setCustomField = (key, k, v) => setCustom((cs) => cs.map((c) => (c.key === key ? { ...c, [k]: v } : c)));
  const [lists, setLists] = useState({ [config.general]: toText(config.checklists[config.general]) });
  const [types, setTypes] = useState({}); // list -> chosen type, for lists that have types
  const chooseType = (c, t) => { setTypes({ ...types, [c]: t }); setLists({ ...lists, [c]: stepsFor(config, c, t) }); };
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const shown = [config.general, ...config.categories.filter((c) => f.categories.includes(c))];

  const setCategories = (v) => {
    set("categories", v);
    setLists((cur) => {
      const next = { ...cur };
      for (const c of v) if (next[c] === undefined) next[c] = stepsFor(config, c, types[c]);
      return next;
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const customs = custom.map((c) => ({ ...c, name: c.name.trim() })).filter((c) => c.name);
      const checklists = Object.fromEntries(shown.map((c) => [c, lists[c] || ""]));
      const owners = { ...f.owners };
      for (const c of customs) { checklists[c.name] = c.tasks; owners[c.name] = c.owner || ""; }
      const created = await api("/api/projects", {
        method: "POST",
        body: { ...f, kind, services: f.categories, owners, types, categories: [...f.categories, ...customs.map((c) => c.name)], links: f.links.filter((l) => l.url.trim()), checklists },
      });
      // Save the custom lists that were ticked for reuse.
      for (const c of customs.filter((x) => x.save)) {
        await api("/api/library", { method: "POST", body: { name: c.name, tasks: c.tasks } });
      }
      onCreated(created, customs.some((x) => x.save));
    } catch (e2) {
      setErr(e2.message);
    } finally { setBusy(false); }
  };

  if (!kind) return <PickKind onPick={setKind} />;
  const noun = kind === "prospect" ? "prospect" : "project";

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-3xl">
      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          <KindTag kind={kind} />
          <Button type="button" variant="ghost" size="sm" onClick={() => setKind("")}>Change</Button>
        </div>
        {err && <Problem>{err}</Problem>}
        <Field label={`${KINDS[kind]} name (used for the Drive folder and Trello card titles)`}><Input type="text" value={f.name} onChange={(e) => set("name", e.target.value)} required maxLength={100} />
        </Field>
        <ClientField label={f.createDrive ? "Client (its Drive folder is named after them)" : "Client"} value={f.client} onChange={(v) => set("client", v)} required={f.createDrive} />
        <WebsiteField label="Website (optional, can add later)" value={f.website} onChange={(v) => set("website", v)} />
        <Group label="Services (each one adds its task list, General is always added)"><Chips options={config.categories} value={f.categories} onChange={setCategories} /></Group>
        {f.categories.includes("Website") && <PlatformField value={f.platform} onChange={(v) => set("platform", v)} />}
        <Group label={`Team on this ${noun}`}><Chips options={config.team} value={f.team} onChange={(v) => set("team", v)} /></Group>

        {shown.map((c) => (
          <Panel key={c} inset>
            <div className="flex flex-wrap items-center justify-between gap-2"><strong className="font-medium">{c}</strong><Hint>{countLines(lists[c])} tasks</Hint></div>
            <Field label={<>{c === config.general ? "Project lead" : "Owner"}</>}><Select className="w-full" value={f.owners[c] || ""} onChange={(e) => set("owners", { ...f.owners, [c]: e.target.value })}>
                <option value="">Unassigned</option>
                {config.team.map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
            </Field>
            <TypePicker config={config} list={c} value={types[c]} onChange={(t) => chooseType(c, t)} />
            <Field label="To-do list (one task per line, edit for this project)"><Textarea className="min-h-36" value={lists[c] || ""} onChange={(e) => setLists({ ...lists, [c]: e.target.value })} />
            </Field>
          </Panel>
        ))}

        {custom.map((c) => (
          <Panel key={c.key} inset>
            <div className="flex flex-wrap items-center gap-2">
              <Input type="text" className="min-w-48 flex-1" placeholder="List name, e.g. Launch, Content, Maintenance" value={c.name} maxLength={40}
                onChange={(e) => setCustomField(c.key, "name", e.target.value)} aria-label="Custom list name" />
              <Hint>{countLines(c.tasks)} tasks</Hint>
              <Button type="button" variant="outline" size="sm" onClick={() => setCustom((cs) => cs.filter((x) => x.key !== c.key))}>Remove</Button>
            </div>
            <Field label="Owner"><Select className="w-full" value={c.owner || ""} onChange={(e) => setCustomField(c.key, "owner", e.target.value)}>
                <option value="">Unassigned</option>
                {config.team.map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Steps (one task per line)"><Textarea className="min-h-36" value={c.tasks} onChange={(e) => setCustomField(c.key, "tasks", e.target.value)} aria-label="Custom list steps" />
            </Field>
            <Check checked={c.save} onChange={(on) => setCustomField(c.key, "save", on)}>Save to library, so it can be picked for future projects</Check>
          </Panel>
        ))}
        <Button type="button" variant="outline" className="justify-self-start"
          onClick={() => setCustom((cs) => [...cs, { key: `${Date.now()}-${cs.length}`, name: "", tasks: "", owner: "", save: true }])}>
          Add a custom list
        </Button>

        <Field label="Project brief (Google Doc link, optional, can add later)"><Input type="url" value={f.briefUrl} onChange={(e) => set("briefUrl", e.target.value)} placeholder="https://docs.google.com/..." />
        </Field>
        <Group label="Other links (optional)"><LinksEditor links={f.links} onChange={(v) => set("links", v)} /></Group>

        <Panel inset>
          <Check checked={f.createDrive} onChange={(on) => set("createDrive", on)}><strong className="font-medium">Create a Google Drive folder for the {noun}</strong></Check>
          {f.createDrive && <FolderPlace kind={kind} client={f.client} />}
        </Panel>
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={busy || !f.name.trim() || (f.createDrive && !f.client.trim())}>{busy ? "Creating..." : f.createDrive ? `Create ${noun} and Drive folder` : `Create ${noun}`}</Button>
          <Hint>Nothing is added to Trello until you click "Add to Trello" on a task.</Hint>
        </div>
  </Panel>
    </form>
  );
}

// ---------- settings ----------

// One list's items. Each row remembers its saved text, so a renamed item isn't taken for a new one.
function ItemsEditor({ label, items, onChange }) {
  const box = useRef(null);
  const [focus, setFocus] = useState(null);
  useEffect(() => {
    if (focus === null) return;
    box.current?.querySelector(`[data-row="${focus}"]`)?.focus();
    setFocus(null);
  }, [focus]);
  const swap = (i, j) => { const next = [...items]; [next[i], next[j]] = [next[j], next[i]]; onChange(next); };
  const insert = (i, row) => { onChange([...items.slice(0, i), row, ...items.slice(i)]); setFocus(row.key); };
  // Pasting several lines makes one item per line.
  const type = (i, value) => {
    const [first, ...rest] = value.split(/\r?\n/);
    const more = rest.filter((x) => x.trim()).map((x) => newRow(x.trim().slice(0, 300)));
    onChange(items.flatMap((r, j) => (j === i ? [{ ...r, text: first.slice(0, 300) }, ...more] : [r])));
    if (more.length) setFocus(more.at(-1).key);
  };
  return (
    <div ref={box} className="grid justify-items-start gap-2">
      {items.length > 0 && (
        <ul className="grid w-full gap-1.5">
          {items.map((r, i) => (
            <li key={r.key} className="flex items-start gap-1">
              <Textarea rows={1} data-row={r.key} className="field-sizing-content min-h-9 min-w-0 flex-1 resize-none bg-background py-1.5" value={r.text}
                placeholder="New item" aria-label={`${label} item ${i + 1}`} onChange={(e) => type(i, e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); insert(i + 1, newRow()); } }} />
              <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label={`Move item ${i + 1} up`}><ArrowUp /></Button>
              <Button type="button" variant="ghost" size="icon" disabled={i === items.length - 1} onClick={() => swap(i, i + 1)} aria-label={`Move item ${i + 1} down`}><ArrowDown /></Button>
              <Button type="button" variant="ghost" size="icon" onClick={() => onChange(items.filter((x) => x !== r))} aria-label={`Delete item ${i + 1}${r.text ? `, ${r.text}` : ""}`}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
      <Button type="button" variant="outline" size="sm" onClick={() => insert(items.length, newRow())}>Add item</Button>
    </div>
  );
}

const quoted = (steps) => steps.map((x) => `"${x}"`).join(", ");
const listLabel = (a) => (a.type ? `${a.list}: ${a.type}` : a.list);

// What a save does to the lists and to current projects, shown before it happens.
function SaveSummary({ changes, targets }) {
  const { added, deleted, removed, renamed } = changes;
  return (
    <span className="grid max-h-[50vh] gap-3 overflow-y-auto">
      {added.length > 0 && (
        <span className="grid gap-1">
          <strong className="font-medium text-foreground">New items</strong>
          {added.map((a) => <span key={listLabel(a)}>{listLabel(a)}: {quoted(a.steps)}</span>)}
          <span>{targets.length
            ? `Also added, not ticked, to ${plural(targets.length, "current project")}: ${targets.map((x) => x.project.name).join(", ")}. Nothing is sent to Trello.`
            : "No current project needs them, so only new projects get them."}</span>
        </span>
      )}
      {(deleted.length > 0 || removed.length > 0) && (
        <span className="grid gap-1">
          <strong className="font-medium text-foreground">Deleted</strong>
          {deleted.map((a) => <span key={listLabel(a)}>{listLabel(a)}: {quoted(a.steps)}</span>)}
          {removed.map((name) => <span key={name}>The whole {name} list</span>)}
          <span>Current projects keep them. New projects won't get them.</span>
        </span>
      )}
      {renamed.length > 0 && (
        <span className="grid gap-1">
          <strong className="font-medium text-foreground">Renamed lists</strong>
          {renamed.map((x) => <span key={x.from}>{x.from} is now {x.to}</span>)}
          <span>Current projects keep the old name, so they won't get items you add to it later.</span>
        </span>
      )}
    </span>
  );
}

function Settings({ config, projects, onSaved }) {
  const tab = useSearchParams().get("tab");
  const [team, setTeam] = useState(toText(config.settings.team));
  const [driveParent, setDriveParent] = useState(config.settings.driveParent || "");
  const [lists, setLists] = useState(() => toDraft(config.settings.lists));
  const [asking, setAsking] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const update = (i, fields) => setLists((ls) => ls.map((l, j) => (j === i ? { ...l, ...fields } : l)));
  const updatePart = (i, pi, fields) => update(i, { parts: lists[i].parts.map((p, j) => (j === pi ? { ...p, ...fields } : p)) });
  const move = (i, d) => {
    const j = i + d;
    if (j < 1 || j >= lists.length) return;
    const next = [...lists];
    [next[i], next[j]] = [next[j], next[i]];
    setLists(next);
  };

  const save = async (added) => {
    setBusy(true); setErr("");
    try {
      await api("/api/settings", { method: "PUT", body: { team, driveParent, lists: fromDraft(lists) } });
      await onSaved(added);
    } catch (e) { setErr(e.message); window.scrollTo(0, 0); } finally { setBusy(false); }
  };
  // Deletes, and anything that reaches current projects, are confirmed first.
  const ask = () => {
    const changes = draftChanges(config.settings.lists, lists);
    if (!Object.values(changes).some((x) => x.length)) return save([]);
    setAsking({ changes, targets: missingItems(projects, fromDraft(lists), changes.added) });
  };

  // The first three tabs are one form, so Save settings saves all of them.
  const page = (content) => (
    <div className="grid max-w-3xl gap-4">
      {err && <Problem>{err}</Problem>}
      {content}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={ask} disabled={busy}>{busy ? "Saving..." : "Save settings"}</Button>
        <Hint>Saves these three tabs to a private file in your Google Drive, not to the Trello board.</Hint>
      </div>
    </div>
  );

  return (
    <SettingsTabs
      initial={tab}
      tabs={[
        { id: "checklists", label: "Checklists", content: page(
          <>
        <p className="max-w-prose text-sm text-muted-foreground">
          These are the starting to-do lists for new projects. A new item is also added to current projects that use the list, not ticked.
          Finished projects are left alone. Deleting or renaming an item only affects new projects. To bring a project fully up to date, remove
          the list from that project and add it again. Nothing changes until you save.
        </p>
        {lists.map((l, i) => (
          <Panel key={l.key} inset>
            <div className="flex flex-wrap items-center gap-2">
              {i === 0 ? (
                <strong className="flex-1 font-medium">{l.name} <Hint>(every project)</Hint></strong>
              ) : (
                <Input type="text" className="min-w-40 flex-1" value={l.name} onChange={(e) => update(i, { name: e.target.value })} aria-label="Category name" maxLength={40} />
              )}
              <Hint>{l.typed ? plural(l.parts.length, "type") : plural(l.parts[0].items.length, "task")}</Hint>
              {i > 0 && (
                <>
                  <Button type="button" variant="outline" size="sm" onClick={() => move(i, -1)} disabled={i === 1}>Up</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => move(i, 1)} disabled={i === lists.length - 1}>Down</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setLists(lists.filter((x) => x !== l))}>Remove</Button>
                </>
              )}
            </div>
            {l.parts.map((t, ti) => (
              <div key={t.key} className="grid gap-2">
                {l.typed && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input type="text" className="min-w-40 flex-1" value={t.name} maxLength={40} onChange={(e) => updatePart(i, ti, { name: e.target.value })} aria-label={`${l.name} type name`} />
                    <Hint>{plural(t.items.length, "task")}</Hint>
                    <Button type="button" variant="outline" size="sm" disabled={l.parts.length < 2}
                      onClick={() => update(i, { parts: l.parts.filter((x) => x !== t) })}>Remove type</Button>
                  </div>
                )}
                <ItemsEditor label={l.typed ? `${l.name} ${t.name}` : l.name} items={t.items} onChange={(items) => updatePart(i, ti, { items })} />
              </div>
            ))}
            {l.typed && <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => update(i, { parts: [...l.parts, newPart()] })}>Add a type</Button>}
          </Panel>
        ))}
        <Button type="button" variant="outline" className="justify-self-start" onClick={() => setLists([...lists, newList()])}>Add a category</Button>
        {asking && (
          <ConfirmDialog open onOpenChange={() => setAsking(null)} title="Save these checklist changes?" confirmLabel="Save changes"
            description={<SaveSummary {...asking} />} onConfirm={async () => { await save(asking.changes.added); setAsking(null); }} />
        )}</>
        ) },
        { id: "team", label: "Team", content: page(
          <Field label="One name per line. Used for assigning people and the Workload page."><Textarea className="min-h-32" value={team} onChange={(e) => setTeam(e.target.value)} />
        </Field>
        ) },
        { id: "drive", label: "Google Drive", content: page(
          <><Field label="Where client folders go: paste a link to a shared drive, or a folder inside one (or in My Drive). Leave empty for the top of My Drive."><Input type="url" value={driveParent} onChange={(e) => setDriveParent(e.target.value)} placeholder="https://drive.google.com/drive/folders/..." />
        </Field>
        <Group label="Folders in every new project">
          <ul className="grid gap-1 text-sm">{PROJECT_FOLDERS.map((x) => <li key={x}>{x}</li>)}</ul>
        </Group>
        <Hint>New projects go in the client&rsquo;s own folder. Clients who haven&rsquo;t signed yet wait in _prospects. Folders you already have stay as they are.</Hint></>
        ) },
        { id: "global", label: "Global", content: <GlobalSettings /> },
      ]}
    />
  );
}

// ---------- workload ----------

function Workload({ workload }) {
  return (
    <>
      <p className="text-sm text-muted-foreground">Counts active and on hold projects. Open tasks are counted in the categories the person owns.</p>
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>{["Person", "Projects", "Categories owned", "Open tasks", "On"].map((h) => <TableHead key={h} className="px-4">{h}</TableHead>)}</TableRow>
          </TableHeader>
          <TableBody>
            {workload.map((w) => (
              <TableRow key={w.name} className="*:px-4 *:py-3">
                <TableCell className="font-medium">{w.name}</TableCell>
                <TableCell className="tabular-nums">{w.activeProjects}</TableCell>
                <TableCell className="tabular-nums">{w.ownedLists}</TableCell>
                <TableCell className="tabular-nums">{w.openTasks}</TableCell>
                <TableCell className="min-w-52 whitespace-normal">{w.projectNames.join(", ") || <Hint>Nothing assigned</Hint>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

// ---------- app shell: passcode gate, top nav, shared data ----------

const DashboardContext = createContext(null);
export const useDashboard = () => useContext(DashboardContext);

// The heading of each screen. The two lists link to each other; a project shows its own name.
function Title({ pathname }) {
  if (pathname === "/") return <PageTitle title="Projects"><Link href="/workload">Workload</Link></PageTitle>;
  if (pathname.startsWith("/workload")) return <PageTitle title="Workload"><Link href="/">Projects</Link></PageTitle>;
  if (pathname.startsWith("/new")) return <div className="mx-auto w-full max-w-3xl"><PageTitle title="New project or prospect" /></div>;
  if (pathname.startsWith("/settings")) return <PageTitle title="Settings" />;
  return null;
}

export function Shell({ children }) {
  const pathname = usePathname();
  const [config, setConfig] = useState(null);
  const [data, setData] = useState({ projects: [], workload: [] });
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const d = await api("/api/dashboard");
      setConfig(toConfig(d)); setData({ projects: d.projects, workload: d.workload });
    } catch (e) {
      // The shared login expired: go to the Overseer sign in page and come back here.
      if (e.status === 401) { window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`); return; }
      setErr(e.message);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  // Clear the green note when moving to another page, except right after it was set.
  useEffect(() => { setNote((n) => (n && n.path === pathname ? n : "")); }, [pathname]);

  const replaceProject = useCallback((p) => setData((d) => {
    const has = d.projects.some((x) => x.id === p.id);
    return { ...d, projects: has ? d.projects.map((x) => (x.id === p.id ? p : x)) : [...d.projects, p] };
  }), []);
  const flash = useCallback((text, path) => setNote({ text, path }), []);

  return (
    <DashboardContext.Provider value={{ config, data, load, loading, replaceProject, flash }}>
      <SuiteHeader
        current="dashboard"
        title={<Link href="/">Dashboard</Link>}
        action={<Button asChild size="sm"><Link href="/new">New Project</Link></Button>}
        settings={(icon, props) => <Link href="/settings" {...props}>{icon}</Link>}
      />
      <main className="grid w-full grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 pt-8 pb-16 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 empty:hidden">
          <Title pathname={pathname} />
          {(pathname === "/" || pathname.startsWith("/workload")) && (
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>{loading ? "Loading..." : "Refresh"}</Button>
          )}
        </div>
        {err && <Problem>{err}</Problem>}
        {note && <Note>{note.text}</Note>}
        {!config && !err ? <p className="text-sm text-muted-foreground">Loading...</p> : config ? children : null}
      </main>
    </DashboardContext.Provider>
  );
}

// ---------- pages ----------

export function ProjectsPage() {
  const { config, data } = useDashboard();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [service, setService] = useState("");
  const [status, setStatus] = useState("");
  const [person, setPerson] = useState("");
  const shown = useMemo(() => data.projects.filter((p) => {
    if (kind && p.kind !== kind) return false;
    if (service === "all" ? !hasAllServices(p.services) : service && !p.services.includes(service) && !p.categories.some((c) => c.name === service)) return false;
    if (!status && p.status === "done") return false;
    if (status && status !== "all" && p.status !== status) return false;
    if (person && !p.team.includes(person) && !p.categories.some((c) => c.owner === person)) return false;
    const hay = `${p.name} ${p.client} ${p.website}`.toLowerCase();
    return !q || hay.includes(q.toLowerCase());
  }), [data.projects, q, kind, service, status, person]);

  return (
    <>
      <ListToolbar search={q} onSearch={setQ} placeholder="Search name, client or website"
        filters={[
          { id: "kind", label: "Type", value: kind, any: "Projects and prospects", options: [["project", "Projects"], ["prospect", "Prospects"]] },
          { id: "service", label: "Service", value: service, any: "Any service", options: [...sortServices([...SERVICES, ...data.projects.flatMap((p) => p.services)]).map((x) => [x, x]), ["all", "All services"]] },
          // Without a status filter the list shows active and on hold projects, as before.
          { id: "status", label: "Status", value: status, any: "Active and on hold", options: [["active", "Active"], ["on hold", "On hold"], ["done", "Done"], ["all", "All"]] },
          { id: "person", label: "Person", value: person, any: "Everyone", options: data.workload.map((w) => [w.name, w.name]) },
        ]}
        onFilter={(id, v) => ({ kind: setKind, service: setService, status: setStatus, person: setPerson })[id](v)}
        onReset={() => { setKind(""); setService(""); setStatus(""); setPerson(""); }}>
        <Hint>{shown.length} shown</Hint>
      </ListToolbar>
      {shown.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4">
          {shown.map((p) => <ProjectCard key={p.id} p={p} general={config.general} />)}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{data.projects.length ? "No projects match." : <>No projects yet. <Link href="/new" className={linkClass}>Create one</Link>.</>}</p>
      )}
    </>
  );
}

export function ProjectPage() {
  const { config, data, replaceProject, load } = useDashboard();
  const { id } = useParams();
  const router = useRouter();
  const project = data.projects.find((p) => p.id === id);
  if (!project) return <Panel><p>That project wasn't found. It may have been removed.</p><Link href="/" className={linkClass}>Back to projects</Link></Panel>;
  return <ProjectView key={project.id} project={project} config={config} onBack={() => { load(); router.push("/"); }} onChange={replaceProject} onLibrary={load} />;
}

export function NewProjectPage() {
  const { config, replaceProject, flash, load } = useDashboard();
  const router = useRouter();
  return (
    <NewProject config={config} onCreated={(p, librarySaved) => {
      replaceProject(p);
      if (librarySaved) load();
      flash(`Created "${p.name}".`, `/projects/${p.id}`);
      router.push(`/projects/${p.id}`);
    }} />
  );
}

export function SettingsPage() {
  const { config, data, load, flash } = useDashboard();
  // New items that didn't reach every project, kept so they can be tried again.
  const [left, setLeft] = useState(null);
  const [busy, setBusy] = useState(false);

  const addToProjects = async (added) => {
    try {
      const r = await api("/api/checklists/add-to-projects", { method: "POST", body: { added } });
      setLeft(r.failed.length ? { added, text: `The checklists are saved, but the new items didn't reach ${r.failed.map((x) => x.name).join(", ")}. ${r.failed[0].error}` } : null);
      return r.updated.length;
    } catch (e) {
      setLeft({ added, text: `The checklists are saved, but the new items may not have reached every current project. ${e.message}` });
      return 0;
    }
  };
  const finish = async (added) => {
    const count = added.length ? await addToProjects(added) : 0;
    flash(count ? `Settings saved. The new items were added to ${plural(count, "current project")}.` : "Settings saved. New projects will use them.", "/settings");
    load();
    window.scrollTo(0, 0);
  };
  const retry = async () => { setBusy(true); await finish(left.added); setBusy(false); };

  return (
    <>
      {left && (
        <div className="grid justify-items-start gap-2">
          <Problem>{left.text}</Problem>
          <Button variant="outline" size="sm" onClick={retry} disabled={busy}>{busy ? "Adding..." : "Try again"}</Button>
        </div>
      )}
      <Settings key={JSON.stringify(config.settings)} config={config} projects={data.projects} onSaved={finish} />
    </>
  );
}

export function WorkloadPage() {
  const { data } = useDashboard();
  return <Workload workload={data.workload} />;
}
