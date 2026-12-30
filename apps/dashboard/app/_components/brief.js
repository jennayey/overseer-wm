"use client";

// "Create project brief" page: a short form (config/brief.js) that makes the client's Google Doc,
// or adds this project's tab to the doc the client already has. After that the team edits the doc.
// A draft of the form is kept in this browser only.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ExternalLink, Sparkles } from "lucide-react";
import { Button } from "@overseer/ui/button";
import { Card } from "@overseer/ui/card";
import { Input } from "@overseer/ui/input";
import { Select } from "@overseer/ui/select";
import { Textarea } from "@overseer/ui/textarea";
import { Tooltip } from "@overseer/ui/tooltip";
import { api, useDashboard } from "./dashboard.js";
import { Check, Chips, Field, Group, Heading, Hint, Note, Panel, Problem } from "./parts.js";
import { FIELDS, FORM } from "../../config/brief.js";
import { changesToBody, clientKey, clientList, prefill, projectChanges } from "../../lib/brief.js";

const draftKey = (id) => `client-brief-draft-${id}`;

// Fields nobody has changed follow the dashboard, so an old draft doesn't bring back old details.
function openForm(p) {
  const start = startForm(p);
  let d;
  try { d = JSON.parse(localStorage.getItem(draftKey(p.id)) || "null"); } catch {}
  if (!d?.answers || !Array.isArray(d.filled)) return start;
  const answers = { ...d.answers };
  for (const k of d.filled) answers[k] = start.answers[k];
  return { ...d, answers, filled: d.filled.filter((k) => k in start.answers) };
}
function writeDraft(id, v) {
  try { v ? localStorage.setItem(draftKey(id), JSON.stringify(v)) : localStorage.removeItem(draftKey(id)); } catch {}
}

// Starting answers from the dashboard. `filled` lists the ones nobody has changed yet.
function startForm(p) {
  const answers = prefill(p, `${window.location.origin}/dashboard/projects/${p.id}`);
  return { answers, filled: Object.keys(answers), newClient: false };
}

/** Marks a field that was filled in from the dashboard. */
function Prefilled() {
  return (
    <Tooltip text="Filled in from the dashboard. You can change it.">
      <span className="inline-flex align-[-2px]">
        <Sparkles aria-hidden className="size-3.5 text-purple-600" />
        <span className="sr-only">(filled in from the dashboard)</span>
      </span>
    </Tooltip>
  );
}

function BriefField({ id, value, filled, team, onChange }) {
  const f = FIELDS[id];
  const label = <>{f.label}{filled && <> <Prefilled /></>}</>;
  const wide = f.wide ? "col-span-full" : "";
  const options = f.type === "team" ? [...new Set([...team, value].filter(Boolean))] : f.type === "select" ? f.options : null;
  const input = { value: value || "", placeholder: f.hint, onChange: (e) => onChange(e.target.value) };
  if (f.type === "chips") {
    return (
      <div role="group" aria-label={f.label} className={`grid gap-1.5 ${wide}`}>
        <span className="text-sm font-medium">{label}</span>
        <Chips options={f.options} value={value || []} onChange={onChange} />
      </div>
    );
  }
  return (
    <Field label={label} className={wide}>
      {options ? (
        <Select className="w-full" value={value || ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">Not set</option>
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </Select>
      ) : f.type === "long" || f.type === "lines" ? <Textarea className="min-h-20" {...input} />
        : <Input type={f.type === "date" ? "date" : "text"} inputMode={f.type === "url" ? "url" : undefined} {...input} />}
    </Field>
  );
}

const NEW = "new";

function ClientPicker({ clients, form, filled, onPick }) {
  const name = form.answers.client || "";
  const known = clients.find((c) => clientKey(c.name) === clientKey(name));
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] items-start gap-4">
        <Field label={<>Client{filled && <> <Prefilled /></>}</>}>
          <Select className="w-full" value={form.newClient ? NEW : known ? `c:${known.name}` : ""}
            onChange={(e) => onPick(e.target.value === NEW ? "" : e.target.value.slice(2), e.target.value === NEW)}>
            <option value="">Pick a client</option>
            {clients.map((c) => <option key={c.name} value={`c:${c.name}`}>{c.name}</option>)}
            <option value={NEW}>Add a new client...</option>
          </Select>
        </Field>
        {form.newClient && (
          <Field label="New client's name"><Input type="text" autoFocus value={name} onChange={(e) => onPick(e.target.value, true)} /></Field>
        )}
      </div>
      {name.trim() && (
        <Hint>
          {known?.hasBrief ? `${known.name} already has a brief. This adds a tab for this project and leaves the rest as it is.`
            : `This makes a new Google Doc for ${name.trim()}, with a tab for this project.`}
        </Hint>
      )}
    </>
  );
}

// Shown after the brief is made, when the form had details that differ from the project.
function UpdateProject({ p, changes, onSaved, onDismiss }) {
  const [off, setOff] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const picked = changes.filter((c) => !off.includes(c.key));
  const save = async () => {
    setBusy(true); setErr("");
    try { onSaved(await api(`/api/projects/${p.id}`, { method: "PATCH", body: changesToBody(p, picked) }), picked.length); } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Panel role="region" aria-label="Update the project too?">
      <div className="grid gap-1">
        <Heading>Update the project on the dashboard too?</Heading>
        <Hint>You changed {changes.length === 1 ? "this" : "these"} in the brief. The project still has the old {changes.length === 1 ? "detail" : "details"}.</Hint>
      </div>
      {err && <Problem>{err}</Problem>}
      <div className="grid gap-3">
        {changes.map((c) => (
          <Check key={c.key} className="items-start [&>button]:mt-0.5" checked={!off.includes(c.key)} disabled={busy}
            onChange={(on) => setOff((x) => (on ? x.filter((k) => k !== c.key) : [...x, c.key]))}>
            <span className="grid min-w-0 gap-0.5 wrap-anywhere">
              <span className="font-medium">{c.label}</span>
              <span className="text-muted-foreground">From {c.from} to <span className="text-foreground">{c.to}</span></span>
            </span>
          </Check>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={save} disabled={busy || !picked.length}>
          {busy ? "Updating..." : changes.length > 1 ? `Update ${picked.length} selected` : "Update project"}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onDismiss} disabled={busy}>Dismiss</Button>
      </div>
    </Panel>
  );
}

export function BriefPage() {
  const { config, data, replaceProject } = useDashboard();
  const { id } = useParams();
  const p = data.projects.find((x) => x.id === id);
  const [form, setForm] = useState(null);
  const [changes, setChanges] = useState([]);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const clients = useMemo(() => clientList(data.projects), [data.projects]);
  const hasBrief = Boolean(p?.briefUrl);

  useEffect(() => { if (p && !form && !hasBrief) setForm(openForm(p)); }, [p, form, hasBrief]);
  useEffect(() => { if (p && form && !hasBrief) writeDraft(p.id, form); }, [p, form, hasBrief]);

  if (!p) return <Panel><p>That project wasn't found. It may have been removed.</p><Link href="/" className="underline underline-offset-4">Back to projects</Link></Panel>;
  const back = <Button asChild variant="outline" size="sm"><Link href={`/projects/${p.id}`}>Back to {p.name}</Link></Button>;

  if (hasBrief) {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <div>{back}</div>
        {note && <Note>{note}</Note>}
        <Panel>
          <Heading>Project brief: {p.name}</Heading>
          <p className="text-sm text-muted-foreground">Your team edits the brief in Google Docs from here on. The dashboard only adds to it and never changes what your team wrote.</p>
          <Button asChild className="justify-self-start"><a href={p.briefUrl} target="_blank" rel="noreferrer">Open brief <ExternalLink aria-hidden /></a></Button>
        </Panel>
        {changes.length > 0 && (
          <UpdateProject p={p} changes={changes} onDismiss={() => setChanges([])}
            onSaved={(x, n) => { replaceProject(x); setChanges([]); setNote(`Updated ${n} ${n === 1 ? "detail" : "details"} on the project.`); }} />
        )}
      </div>
    );
  }
  if (!form) return <p className="text-sm text-muted-foreground">Loading...</p>;

  const a = form.answers;
  const team = [...config.team, ...p.team];
  const known = clients.find((c) => clientKey(c.name) === clientKey(a.client));
  const set = (key, v) => setForm((f) => ({ ...f, answers: { ...f.answers, [key]: v }, filled: f.filled.filter((k) => k !== key) }));
  const pick = (name, newClient) => setForm((f) => ({ ...f, newClient, answers: { ...f.answers, client: name }, filled: f.filled.filter((k) => k !== "client") }));
  const asked = (key) => {
    const f = FIELDS[key];
    if (f.newClientOnly && known?.hasBrief) return false;
    if (f.service && !a.services?.includes(f.service)) return false;
    return !(f.retainer && !["Monthly retainer", "Mixed"].includes(a.projectType));
  };
  const create = async () => {
    setBusy(true); setErr(""); setNote("");
    // Hidden fields keep their text in the draft but are not sent.
    const answers = Object.fromEntries(Object.entries(a).filter(([k]) => k === "client" || asked(k)));
    try {
      const made = await api(`/api/projects/${p.id}/brief`, { method: "POST", body: { client: known?.name || a.client, answers } });
      writeDraft(p.id, null);
      // Only what someone changed in the form, not what the dashboard filled in.
      setChanges(projectChanges(made, { ...answers, client: made.briefClient }).filter((c) => !form.filled.includes(c.key)));
      setNote(known?.hasBrief ? `Added a tab for ${p.name} to ${known.name}'s brief.` : `Created the brief for ${made.briefClient}.`);
      replaceProject(made);
      window.scrollTo(0, 0);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const action = <Button type="button" size="sm" onClick={create} disabled={busy || !a.client?.trim()}>{busy ? "Creating, this can take a minute..." : known?.hasBrief ? "Add project to brief" : "Create brief"}</Button>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {back}
        <span className="flex-1" />
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => { setForm(startForm(p)); setErr(""); setNote("Started over from the project's details."); }}>Start over</Button>
        {action}
      </div>
      {note && <Note>{note}</Note>}

      <Panel>
        <Heading>Project brief: {p.name}</Heading>
        <p className="text-sm text-muted-foreground">
          Fill in the basics. Only the client is needed; the rest can be added in the Google Doc later. Fields with <Prefilled /> were filled in from the
          dashboard, and changing them here only changes the brief. No passwords and nothing financial.
        </p>
        <ClientPicker clients={clients} form={form} filled={form.filled.includes("client")} onPick={pick} />
      </Panel>

      {FORM.map((g) => {
        const keys = g.fields.map(([key]) => key).filter(asked);
        if (!keys.length) return null;
        const body = (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] items-start gap-4">
            {keys.map((key) => <BriefField key={key} id={key} value={a[key]} team={team} filled={form.filled.includes(key)} onChange={(v) => set(key, v)} />)}
          </div>
        );
        if (!g.folded) return <Panel key={g.id}><Heading>{g.title}</Heading>{body}</Panel>;
        const done = keys.filter((k) => a[k]).length;
        return (
          <Card key={g.id} className="block p-5 shadow-none"><details>
            <summary className="cursor-pointer"><strong className="font-semibold">{g.title}</strong> <Hint>({done} of {keys.length} filled in, click to see them)</Hint></summary>
            <div className="mt-4">{body}</div>
          </details></Card>
        );
      })}

      {err && <Problem>{err}</Problem>}
      <div>{action}</div>
    </div>
  );
}
