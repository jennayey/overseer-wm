"use client";

// Settings for the one-way alerts to a Google Chat space: the webhook link, and the list of alerts.

import { useRef, useState } from "react";
import { CircleHelp, Pencil, Trash2 } from "lucide-react";
import { SecretField } from "@overseer/settings/api-keys";
import { Badge } from "@overseer/ui/badge";
import { Button } from "@overseer/ui/button";
import { ConfirmDialog } from "@overseer/ui/confirm-dialog";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@overseer/ui/dialog";
import { Input } from "@overseer/ui/input";
import { Select } from "@overseer/ui/select";
import { toast } from "@overseer/ui/sonner";
import { Switch } from "@overseer/ui/switch";
import { Textarea } from "@overseer/ui/textarea";
import { useUnsavedChanges } from "@overseer/ui/unsaved-changes";
import { Tooltip } from "@overseer/ui/tooltip";
import { ALERTS, MAX_DAYS, MAX_NAME, NEW_MESSAGE, TIMES, WEEK, WEEKDAYS, chatParts, fill, tagsAll, textProblem, timeLabel, whenLabel } from "./alert-text.js";
import { api } from "./api.js";
import { Chips, Field, Group, Heading, Hint, Note, Panel, Problem } from "./parts.js";

const GUIDE = "https://developers.google.com/workspace/chat/quickstart/webhooks";
const BUILT_IN = {
  month: { name: "Monthly reminder", about: "Lists the active retainers that don't have the new month yet. Nothing is sent when they all have it." },
  finished: { name: "Project at 100%", about: "Sent when the last open task of a project is done. Outside these hours it waits until the next work hours start." },
};

function Help({ label, about, children }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="-ml-2 justify-self-start text-muted-foreground"><CircleHelp aria-hidden />{label}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{label}</DialogTitle>
        <DialogDescription>{about}</DialogDescription>
        {children}
        <div className="flex justify-end"><DialogClose asChild><Button type="button" variant="outline">Close</Button></DialogClose></div>
      </DialogContent>
    </Dialog>
  );
}

const AlertsHelp = () => (
  <Help label="What are space alerts?" about="Short messages that Overseer posts by itself in one Google Chat space, so the team doesn't have to open Clients and Projects to know.">
    <ul className="grid list-disc gap-1.5 pl-5 text-sm">
      <li>Two alerts come with Overseer. One reminds you to add the new month to your retainers. The other says when a project reaches 100%.</li>
      <li>You can add your own messages too, such as a reminder to fill in time logs. Pick the days and the time, and Overseer sends them.</li>
      <li>You can change what each one says, or switch it off. Type @all to notify everyone in the space.</li>
      <li>It only goes one way. Overseer can&rsquo;t read the space or answer anyone there.</li>
    </ul>
  </Help>
);

const LinkHelp = () => (
  <Help label="How do I get the link?" about="A webhook is a private link that lets Overseer post in one space. Make it on a computer, not in the phone app.">
    <ol className="grid list-decimal gap-1.5 pl-5 text-sm">
      <li>Open chat.google.com and go to the space.</li>
      <li>Click the arrow next to the space&rsquo;s name, then Apps &amp; integrations.</li>
      <li>Click Add webhooks, name it Overseer, and click Save.</li>
      <li>Open the More menu next to the webhook and click Copy link.</li>
      <li>Paste the link here.</li>
    </ol>
    <p className="text-sm text-muted-foreground">
      No Add webhooks button? Your Google Workspace admin has to allow webhooks first.{" "}
      <a href={GUIDE} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-foreground">Google&rsquo;s guide</a>
    </p>
  </Help>
);

function Preview({ text }) {
  return (
    <p className="rounded-md border bg-muted/50 px-3 py-2 text-sm whitespace-pre-wrap wrap-anywhere">
      {chatParts(text).map((x, i) => <span key={i} className={x.tag ? "rounded bg-foreground/10 px-1 font-medium" : x.bold ? "font-semibold" : x.italic ? "italic" : x.link ? "underline underline-offset-4" : undefined}>{x.text}</span>)}
    </p>
  );
}

function TimeField({ label, value, onChange }) {
  return (
    <Field label={label}>
      <Select className="w-full" value={value} onChange={(e) => onChange(e.target.value)}>
        {TIMES.map((t) => <option key={t} value={t}>{timeLabel(t)}</option>)}
      </Select>
    </Field>
  );
}

const shortDay = (d) => WEEKDAYS[d].slice(0, 3);

function WeekdayField({ label, value, onChange }) {
  return (
    <Group label={label}>
      <Chips options={WEEK.map(shortDay)} value={value.map(shortDay)} onChange={(names) => onChange(WEEK.filter((d) => names.includes(shortDay(d))))} />
    </Group>
  );
}

function DateField({ value, onChange }) {
  return (
    <Group label="Dates">
      <div className="grid max-w-xs grid-cols-7 gap-1">
        {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => (
          <Button key={n} type="button" size="sm" variant={value.includes(n) ? "default" : "outline"} aria-pressed={value.includes(n)} className="px-0"
            onClick={() => onChange(value.includes(n) ? value.filter((x) => x !== n) : [...value, n].sort((a, b) => a - b))}>{n}</Button>
        ))}
      </div>
      {value.some((n) => n > 28) && <Hint>In a month without that date, it goes out on the last day.</Hint>}
    </Group>
  );
}

/** Changes one alert, or makes a new message. `kind` is month, finished or message. */
function EditDialog({ kind, alert, connected, onSave, onClose }) {
  const [value, setValue] = useState({ ...NEW_MESSAGE, ...alert, text: alert.text || ALERTS[kind].text });
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const leave = useUnsavedChanges(value);
  const box = useRef(null);
  const set = (fields) => setValue((v) => ({ ...v, ...fields }));
  const own = kind === "message";
  const problem = textProblem(kind, value.text.trim());

  // Puts it where the cursor is, over anything selected.
  const insert = (piece) => {
    box.current.focus();
    box.current.setRangeText(piece, box.current.selectionStart, box.current.selectionEnd, "end");
    set({ text: box.current.value });
  };
  const save = async (e) => {
    e.preventDefault();
    setBusy("save"); setErr("");
    try { await onSave(value); } catch (x) { setErr(x.message); setBusy(""); }
  };
  const test = async () => {
    setBusy("test"); setErr("");
    try {
      await api("/api/alerts/test", { method: "POST", body: { kind, text: value.text } });
      toast.success("Test message sent", { description: "Look for it in your Google Chat space." });
    } catch (x) { setErr(x.message); } finally { setBusy(""); }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && leave(onClose)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogTitle>{own ? (alert.id ? "Edit message" : "Add a message") : BUILT_IN[kind].name}</DialogTitle>
        <DialogDescription>{own ? "Overseer sends it on the days and at the time you pick." : BUILT_IN[kind].about}</DialogDescription>
        <form onSubmit={save} className="grid gap-4">
          {own && <Field label="Name"><Input value={value.name} maxLength={MAX_NAME} placeholder="Time logs" onChange={(e) => set({ name: e.target.value })} /></Field>}
          {own && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Repeats">
                <Select className="w-full" value={value.repeat} onChange={(e) => set({ repeat: e.target.value })}>
                  <option value="week">On days of the week</option>
                  <option value="month">On dates of the month</option>
                </Select>
              </Field>
              <TimeField label="Time (Manila)" value={value.time} onChange={(time) => set({ time })} />
            </div>
          )}
          {own && (value.repeat === "month" ? <DateField value={value.dates} onChange={(dates) => set({ dates })} /> : <WeekdayField label="Days" value={value.weekdays} onChange={(weekdays) => set({ weekdays })} />)}
          {kind === "month" && (
            <div className="grid gap-1.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Days before the new month">
                  <Select className="w-full" value={String(value.days)} onChange={(e) => set({ days: Number(e.target.value) })}>
                    {Array.from({ length: MAX_DAYS }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? "1 day" : `${n} days`}</option>)}
                  </Select>
                </Field>
                <TimeField label="Time (Manila)" value={value.time} onChange={(time) => set({ time })} />
              </div>
              <Hint>If that day is a weekend, it goes out the Friday before. The bar in Clients and Projects always shows 3 days before.</Hint>
            </div>
          )}
          {kind === "finished" && (
            <>
              <WeekdayField label="Work days" value={value.weekdays} onChange={(weekdays) => set({ weekdays })} />
              <div className="grid gap-3 sm:grid-cols-2">
                <TimeField label="From (Manila)" value={value.start} onChange={(start) => set({ start })} />
                <TimeField label="To (Manila)" value={value.end} onChange={(end) => set({ end })} />
              </div>
            </>
          )}
          <Field label="Message">
            <Textarea ref={box} className="field-sizing-content min-h-20" value={value.text} aria-invalid={Boolean(problem)} onChange={(e) => set({ text: e.target.value })}
              placeholder={own ? "Please fill in your time logs for {day}." : undefined} />
          </Field>
          <div className="flex flex-wrap items-center gap-1.5">
            <Hint>Click to add</Hint>
            {[...Object.keys(ALERTS[kind].placeholders).map((x) => `{${x}}`), "@all"].map((x) => (
              <Button key={x} type="button" variant="secondary" size="xs" className="font-mono font-normal" aria-label={`Add ${x} to the message`} onClick={() => insert(x)}>{x}</Button>
            ))}
            <Hint>or type *bold*.</Hint>
          </div>
          {problem ? <Problem>{problem}</Problem> : value.text.trim() && <Group label="Preview, with examples"><Preview text={fill(value.text.trim(), ALERTS[kind].placeholders)} /></Group>}
          {tagsAll(value.text) && <Hint>@all notifies everyone in the space, also when you send a test.</Hint>}
          {err && <Problem>{err}</Problem>}
          <div className="flex flex-wrap justify-end gap-2">
            {!own && value.text.trim() !== ALERTS[kind].text && <Button type="button" variant="ghost" className="mr-auto" onClick={() => set({ text: ALERTS[kind].text })}>Use the default message</Button>}
            <Button type="button" variant="outline" disabled={!connected || Boolean(busy) || Boolean(problem) || !value.text.trim()} onClick={test}>{busy === "test" ? "Sending..." : "Send a test"}</Button>
            <Button type="submit" disabled={Boolean(busy) || Boolean(problem)}>{busy === "save" ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** `initial` is { connected, hint, scheduled, month, finished, messages }. The link itself never reaches the browser. */
export function SpaceAlerts({ initial, onSaved }) {
  const [alerts, setAlerts] = useState(initial);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [saving, setSaving] = useState("");

  const put = async (body) => {
    const next = await api("/api/alerts", { method: "PUT", body });
    setAlerts(next);
    onSaved(); // so the change is still there after opening another page
    return next;
  };
  const shown = (a) => ({ source: a.connected ? "saved" : "none", hint: a.hint });
  const rows = [
    ...Object.keys(BUILT_IN).map((kind) => ({ key: kind, kind, name: BUILT_IN[kind].name, alert: alerts[kind] })),
    ...alerts.messages.map((m) => ({ key: m.id, kind: "message", name: m.name, alert: m })),
  ];
  const toggle = async ({ key, kind, name, alert }, on) => {
    setSaving(key);
    try {
      await put({ [kind]: { ...alert, on } });
      toast.success(`${name} is ${on ? "on" : "off"}`);
    } catch (e) { toast.error("Not saved", { description: e.message }); } finally { setSaving(""); }
  };

  return (
    <div className="grid max-w-3xl gap-4">
      <AlertsHelp />
      <Panel>
        <SecretField id="space-webhook" label="Webhook link" noun="Link" initial={shown(initial)} store={async (webhook) => shown(await put({ webhook }))}
          removeNote="Alerts stop until you add a link again. The webhook stays in the space until you delete it there." />
        <LinkHelp />
      </Panel>
      {alerts.connected && !alerts.scheduled && <Note>Alerts that go out at a set time aren&rsquo;t running yet. In Vercel, add CRON_SECRET to the overseer-dashboard project, with 16 or more random letters and numbers, then redeploy.</Note>}
      <Panel>
        <div className="flex items-center justify-between gap-3">
          <Heading>Alerts</Heading>
          <Button type="button" size="sm" onClick={() => setEditing({ kind: "message", alert: NEW_MESSAGE })}>Add a message</Button>
        </div>
        <ul className="divide-y border-t">
          {rows.map((row) => (
            <li key={row.key} className="flex items-center gap-2 py-2.5 last:pb-0">
              <Switch className="mr-1" checked={row.alert.on} disabled={Boolean(saving)} onCheckedChange={(on) => toggle(row, on)} aria-label={`${row.name} on`} />
              <div className="grid min-w-0 flex-1 gap-0.5">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium wrap-anywhere">{row.name}{row.kind !== "message" && <Badge variant="secondary">Built in</Badge>}</span>
                <Hint>{whenLabel(row.kind, row.alert)}</Hint>
              </div>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${row.name}`} onClick={() => setEditing(row)}><Pencil /></Button>
              {row.kind === "message"
                ? <Button type="button" variant="ghost" size="icon-sm" aria-label={`Delete ${row.name}`} onClick={() => setDeleting(row)}><Trash2 /></Button>
                : (
                  // Not `disabled`, which would also switch off the tooltip.
                  <Tooltip text="Built into Overseer, so it can't be deleted. Switch it off instead.">
                    <Button type="button" variant="ghost" size="icon-sm" aria-disabled className="opacity-50 hover:bg-transparent" aria-label={`Delete ${row.name}`}><Trash2 /></Button>
                  </Tooltip>
                )}
            </li>
          ))}
        </ul>
      </Panel>
      {editing && (
        <EditDialog key={editing.key || "new"} kind={editing.kind} alert={editing.alert} connected={alerts.connected} onClose={() => setEditing(null)}
          onSave={async (value) => { await put({ [editing.kind]: value }); setEditing(null); toast.success("Alert saved"); }} />
      )}
      {deleting && (
        <ConfirmDialog open onOpenChange={() => setDeleting(null)} title={`Delete ${deleting.name}?`} confirmLabel="Delete"
          description="Overseer stops sending it. Messages already in the space stay there. To pause it, switch it off instead."
          onConfirm={async () => {
            try { await put({ remove: deleting.key }); setDeleting(null); toast.success("Alert deleted"); } catch (e) { toast.error("Not deleted", { description: e.message }); }
          }} />
      )}
    </div>
  );
}
