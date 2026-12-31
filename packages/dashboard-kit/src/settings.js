"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GlobalSettings } from "@overseer/settings/api-keys";
import { recheckSettings } from "@overseer/settings/missing-settings";
import { ArrowDown, ArrowUp, CircleHelp, Trash2 } from "lucide-react";
import { Button } from "@overseer/ui/button";
import { ConfirmDialog } from "@overseer/ui/confirm-dialog";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@overseer/ui/dialog";
import { Input } from "@overseer/ui/input";
import { SettingsTabs } from "@overseer/ui/settings-tabs";
import { toast } from "@overseer/ui/sonner";
import { Textarea } from "@overseer/ui/textarea";
import { useUnsavedChanges } from "@overseer/ui/unsaved-changes";
import { api } from "./api.js";
import { SpaceAlerts } from "./space-alerts.js";
import { draftChanges, fromDraft, missingItems, newList, newPart, newRow, retainersLosing, toDraft } from "./checklists.js";
import { PROJECT_FOLDERS } from "./drive-folders.js";
import { Field, Group, Hint, Panel, Problem } from "./parts.js";
import { plural, toText } from "./text.js";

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
function SaveSummary({ changes, targets, losing }) {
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
          <span>Retainers that repeat a list get its new items from the next month you add.</span>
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
      {losing.length > 0 && (
        <span className="grid gap-1">
          <strong className="font-medium text-foreground">Retainers to update</strong>
          <span>{losing.map((p) => p.name).join(", ")} {losing.length > 1 ? "repeat" : "repeats"} a list you deleted or renamed. Pick the list again in the project settings before adding the next month.</span>
        </span>
      )}
    </span>
  );
}

// The rules for lists, behind a button so they don't push the lists down.
function ListsHelp() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="-ml-2 justify-self-start text-muted-foreground"><CircleHelp aria-hidden />How do Lists work?</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>How do Lists work?</DialogTitle>
        <DialogDescription>
          Use these lists once on a project, or every month on a retainer. A new item is also added to current projects that use the list, not ticked.
          Finished projects are left alone. Deleting or renaming an item only affects new projects. Retainers get every change from the next month you add.
          To bring a project fully up to date, remove the list from that project and add it again. Nothing changes until you save.
        </DialogDescription>
        <div className="flex justify-end"><DialogClose asChild><Button type="button" variant="outline">Close</Button></DialogClose></div>
      </DialogContent>
    </Dialog>
  );
}

function Editor({ settings, projects, alerts, onSaved, onAlerts, embedded, tab, onTab }) {
  const [team, setTeam] = useState(toText(settings.team));
  const [driveParent, setDriveParent] = useState(settings.driveParent || "");
  const [lists, setLists] = useState(() => toDraft(settings.lists));
  const [saved, setSaved] = useState({ team, driveParent, lists });
  const [asking, setAsking] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useUnsavedChanges({ team, driveParent, lists }, { saved });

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
      setSaved({ team, driveParent, lists });
      recheckSettings();
      await onSaved(added);
    } catch (e) { setErr(e.message); window.scrollTo(0, 0); } finally { setBusy(false); }
  };
  // Deletes, and anything that reaches current projects, are confirmed first.
  const ask = () => {
    const changes = draftChanges(settings.lists, lists);
    if (!Object.values(changes).some((x) => x.length)) return save([]);
    setAsking({ changes, targets: missingItems(projects, fromDraft(lists), changes.added), losing: retainersLosing(projects, changes) });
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
      onChange={onTab}
      nested={embedded}
      tabs={[
        { id: "checklists", label: "Checklists", content: page(
          <>
        <ListsHelp />
        {lists.map((l, i) => (
          <Panel key={l.key} inset>
            <div className="flex flex-wrap items-center gap-2">
              {i === 0 ? (
                <strong className="flex-1 font-medium">{l.name} <Hint>(every project)</Hint></strong>
              ) : (
                <Input type="text" className="min-w-40 flex-1" value={l.name} onChange={(e) => update(i, { name: e.target.value })} aria-label="List name" maxLength={40} />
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
        <Button type="button" variant="outline" className="justify-self-start" onClick={() => setLists([...lists, newList()])}>Add a list</Button>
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
        { id: "alerts", label: "Space Alerts", content: <SpaceAlerts initial={alerts} onSaved={onAlerts} /> },
        ...(embedded ? [] : [{ id: "global", label: "Global", content: <GlobalSettings /> }]),
      ]}
    />
  );
}

/**
 * The dashboard's own settings, without loading them. The settings page of the home app shows them too
 * (`embedded`), without the Global tab, because that page already has the shared keys.
 */
export function DashboardSettings({ settings, projects, alerts, initial, onDone, embedded = false }) {
  // Kept here because the editor starts again after a save, and should stay on the same tab.
  const [tab, setTab] = useState(initial);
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
    toast.success("Settings saved", { description: count ? `The new items were added to ${plural(count, "current project")}.` : undefined });
    onDone();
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
      <Editor key={JSON.stringify(settings)} settings={settings} projects={projects} alerts={alerts} onSaved={finish} onAlerts={onDone} embedded={embedded} tab={tab} onTab={setTab} />
    </>
  );
}

/** The same settings for the home app. It loads them from the dashboard, which reads them from Google Drive. */
export function EmbeddedDashboardSettings({ initial }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { setData(await api("/api/dashboard")); setErr(""); } catch (e) { setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {err && (
        <div className="grid justify-items-start gap-2">
          <Problem>{err}</Problem>
          <Button variant="outline" size="sm" onClick={load}>Try again</Button>
        </div>
      )}
      {data
        ? <DashboardSettings embedded settings={data.settings} projects={data.projects} alerts={data.alerts} initial={initial} onDone={load} />
        : !err && <p className="text-sm text-muted-foreground">Loading the Clients and Projects settings...</p>}
    </div>
  );
}
