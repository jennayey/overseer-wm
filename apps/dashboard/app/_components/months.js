"use client";

// Monthly retainers: the lists that repeat, the months on a project, and the bar that asks for the next one.

import { useId, useState } from "react";
import Link from "next/link";
import { CalendarPlus, ChevronDown } from "lucide-react";
import { Button } from "@overseer/ui/button";
import { ConfirmDialog } from "@overseer/ui/confirm-dialog";
import { CountBadge } from "@overseer/ui/count-badge";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@overseer/ui/dialog";
import { Progress } from "@overseer/ui/progress";
import { Select } from "@overseer/ui/select";
import { toast } from "@overseer/ui/sonner";
import { cn } from "@overseer/ui/utils";
import { api } from "@overseer/dashboard-kit/api.js";
import { Chips, Field, Group, Heading, Hint, Panel, Problem } from "@overseer/dashboard-kit/parts.js";
import { plural } from "@overseer/dashboard-kit/text.js";
import { addMonths, daysToMonth, dueMonth, localDay, monthLabel, monthlyProblem, monthlySteps, retainersWithout } from "../../lib/months.js";
import { AddTask, TaskRow, TypePicker, linkClass, useDashboard } from "./dashboard.js";

const percent = (x) => (x.total ? Math.round((x.done / x.total) * 100) : 0);

async function addMonth(project, month) {
  const r = await api(`/api/projects/${project.id}/months`, { method: "POST", body: { month } });
  // What didn't work stays visible on the month itself, with a button to try again.
  if (r.problems.length) toast.warning(`${monthLabel(month)} added to ${project.name}, but not everything`, { description: r.problems.join(" "), duration: 15000 });
  return r;
}

// ---------- picking the lists ----------

/** Which lists from Settings repeat every month. `value` is [{ name, type, owner }]. `owners` are the owners of the project's own lists. */
export function RepeatingLists({ config, team, value, onChange, owners = {} }) {
  const all = [config.general, ...config.categories];
  const gone = value.filter((x) => !all.includes(x.name)).map((x) => x.name);
  const update = (name, fields) => onChange(value.map((x) => (x.name === name ? { ...x, ...fields } : x)));
  return (
    <Panel inset>
      <Group label="Lists that repeat every month">
        <Chips options={[...all, ...gone]} value={value.map((x) => x.name)}
          onChange={(names) => onChange(names.map((name) => value.find((x) => x.name === name) || { name, type: config.types[name]?.[0]?.name || "", owner: "" }))} />
      </Group>
      <Hint>Each new month gets a fresh copy of these lists as they are in Settings that day. Months you already added don&rsquo;t change. <Link href="/settings" className={linkClass}>Make a new list in Settings</Link></Hint>
      {gone.length > 0 && <Hint>{gone.join(", ")} {gone.length > 1 ? "aren't" : "isn't"} in Settings anymore. Take {gone.length > 1 ? "them" : "it"} off and pick another list.</Hint>}
      {value.map((x) => (
        <div key={x.name} className="grid items-end gap-3 sm:grid-cols-2">
          <Field label={`${x.name} owner each month`}>
            <Select className="w-full" value={x.owner} onChange={(e) => update(x.name, { owner: e.target.value })}>
              <option value="">{owners[x.name] ? `${owners[x.name]}, who owns ${x.name} on this project` : "Unassigned"}</option>
              {team.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </Field>
          <TypePicker config={config} list={x.name} value={x.type} onChange={(type) => update(x.name, { type })} />
        </div>
      ))}
    </Panel>
  );
}

// ---------- on the project ----------

/** Asks which month, and says what it will add. */
export function AddMonthDialog({ project: p, config, onClose, onAdded, onPickLists }) {
  const today = localDay();
  const options = [0, 1, 2].map((n) => addMonths(today.slice(0, 7), n)).filter((m) => !p.months.some((x) => x.month === m));
  const [month, setMonth] = useState(options.includes(dueMonth(today)) ? dueMonth(today) : options[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const problem = monthlyProblem(p.monthly, config.settings.lists);
  const { found } = monthlySteps(p.monthly, config.settings.lists);
  const add = async () => {
    setBusy(true); setErr("");
    try { onAdded((await addMonth(p, month)).project, month); } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Add a month</DialogTitle>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          {[["Client", p.client || "Not set"], ["Project", p.name]].map(([label, value]) => (
            <div key={label} className="grid content-start gap-1"><dt className="text-muted-foreground">{label}</dt><dd className="font-medium wrap-anywhere">{value}</dd></div>
          ))}
        </dl>
        {err && <Problem>{err}</Problem>}
        {!options.length ? <p className="text-sm">This month and the next two are already added.</p> : problem ? (
          <p className="text-sm">{problem}. Pick the lists that repeat every month first.</p>
        ) : (
          <>
            <Field label="Month">
              <Select className="w-full" value={month} disabled={busy} onChange={(e) => setMonth(e.target.value)}>
                {options.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
              </Select>
            </Field>
            <ul className="grid list-disc gap-1 pl-4 text-sm">
              <li>Tasks: {found.map((l) => `${l.name} (${l.steps.length})`).join(", ")}</li>
              <li>{p.briefDocId ? `A ${monthLabel(month)} tab in the client's brief` : "No brief tab, because this project has no brief yet"}</li>
              <li>{p.driveFolderUrl ? "A folder for the month in the project's Drive folder" : "No month folder, because this project has no Drive folder yet"}</li>
            </ul>
            <Hint>Nothing goes to Trello until you click Add to Trello.</Hint>
          </>
        )}
        <div className="flex justify-end gap-2">
          <DialogClose asChild><Button variant="outline" disabled={busy}>{options.length ? "Cancel" : "Close"}</Button></DialogClose>
          {options.length > 0 && (problem ? <Button onClick={onPickLists}>Pick lists</Button> : <Button onClick={add} disabled={busy}>{busy ? "Adding..." : `Add ${monthLabel(month)}`}</Button>)}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RemoveMonth({ month, tasks, busy, onRemove }) {
  const [open, setOpen] = useState(false);
  const cards = tasks.filter((t) => t.trello).length;
  return (
    <>
      <Button variant="ghost" size="sm" disabled={busy} onClick={() => setOpen(true)}>{busy ? "Removing..." : "Remove month"}</Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} title={`Remove ${month.label} from this project?`} confirmLabel="Remove month"
        description={`Its ${plural(tasks.length, "task")} and their ticks are deleted${cards ? `, and ${plural(cards, "Trello card")} too` : ""}. This can't be undone. Its Drive folder and brief tab stay.`}
        onConfirm={async () => { await onRemove(); setOpen(false); }} />
    </>
  );
}

/** A tab for each month, newest first. Each one shows that month's lists one under the other. */
export function MonthsPanel({ project: p, open, onOpen, busy, run, actions }) {
  if (!p.months.length) return <Panel><Heading>Monthly tasks</Heading><Hint>No months yet. Add month brings in the lists that repeat.</Hint></Panel>;
  const now = localDay().slice(0, 7);
  const m = p.months.find((x) => x.month === open) || p.months.find((x) => x.month === now) || p.months[0];
  const tasks = p.tasks.filter((t) => t.month === m.month);
  const notSent = tasks.filter((t) => !t.trello);
  const base = `/api/projects/${p.id}`;
  const canTab = !m.tabUrl && p.briefDocId;
  const canFolder = !m.folderUrl && p.driveFolderUrl;
  const sendKey = `trello-${m.month}`;
  const finish = () => run("month", async () => (await addMonth(p, m.month)).project);
  const remove = () => run("month", async () => {
    const r = await api(`${base}/months/${m.month}`, { method: "DELETE" });
    if (r.error) toast.error(r.error, { duration: 15000 });
    return r.project;
  });
  return (
    <Panel>
      <div role="group" aria-label="Months" className="-mx-4 -mt-4 flex gap-4 overflow-x-auto border-b px-4">
        {p.months.map((x) => {
          const on = x === m;
          return (
            <button key={x.month} type="button" aria-pressed={on} onClick={() => onOpen(x.month)}
              className={cn("-mb-px flex h-10 shrink-0 items-center gap-1.5 border-b-2 text-sm font-medium outline-none focus-visible:bg-accent", on ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {x.label}
              <CountBadge count={x.total - x.done} active={on} label="not done" />
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Heading>{m.label}</Heading>
          {m.tabUrl && <a className={cn("text-sm", linkClass)} href={m.tabUrl} target="_blank" rel="noreferrer">Brief tab</a>}
          {m.folderUrl && <a className={cn("text-sm", linkClass)} href={m.folderUrl} target="_blank" rel="noreferrer">Drive folder</a>}
          {(canTab || canFolder) && (
            <Button variant="outline" size="xs" disabled={busy.month} onClick={finish}>{busy.month ? "Working..." : `Add ${[canTab && "brief tab", canFolder && "Drive folder"].filter(Boolean).join(" and ")}`}</Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Hint className="mr-1.5 tabular-nums">{m.done}/{m.total}, {percent(m)}%</Hint>
          {notSent.length > 1 && (
            <Button variant="outline" size="sm" disabled={busy[sendKey]} onClick={() => actions.sendToTrello(sendKey, notSent.map((t) => t.id))}>
              {busy[sendKey] ? "Adding..." : `Add all ${notSent.length} to Trello`}
            </Button>
          )}
          <RemoveMonth month={m} tasks={tasks} busy={busy.month} onRemove={remove} />
        </div>
      </div>
      <Progress value={percent(m)} aria-label={`${m.label} tasks done`} />
      {m.lists.map((l) => (
        <section key={l.name} aria-label={`${l.name}, ${m.label}`} className="grid grid-cols-[minmax(0,1fr)] gap-1 pt-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium">{l.name} {l.owner && <Hint>({l.owner})</Hint>}</h3>
            <Hint className="tabular-nums">{l.done}/{l.total}</Hint>
          </div>
          <ul>
            {tasks.filter((t) => t.category === l.name).map((t) => (
              <TaskRow key={t.id} task={t} busy={busy[t.id] || busy[sendKey]}
                onToggle={(d) => actions.toggle(t, d)} onRename={(n) => actions.rename(t, n)} onDelete={() => actions.remove(t)}
                onTrello={() => actions.sendToTrello(t.id, [t.id])} />
            ))}
          </ul>
        </section>
      ))}
      {!tasks.length && <Hint>No tasks in this month.</Hint>}
      <AddTask key={m.month} disabled={busy[`add-${m.month}`]} lists={[...new Set([...m.lists, ...p.monthly].map((l) => l.name))]}
        onAdd={(name, trello, list) => actions.addTask(list, name, trello, m.month)} />
    </Panel>
  );
}

// ---------- the bar ----------

const starts = (days) => (days > 1 ? `starts in ${plural(days, "day")}` : days === 1 ? "starts tomorrow" : "has started");

/**
 * Shows from 3 days before a month (the Friday before when that is a weekend) while an active
 * retainer doesn't have that month. It goes away by itself, so it has no close button.
 */
export function RetainerAlert() {
  const { config, data, replaceProject } = useDashboard();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(""); // the project being added
  const [errors, setErrors] = useState({});
  const listId = useId();
  if (!config) return null;
  const today = localDay();
  const month = dueMonth(today);
  const label = monthLabel(month);
  const rows = retainersWithout(data.projects, month).map((p) => ({ p, problem: monthlyProblem(p.monthly, config.settings.lists) }));
  if (!rows.length) return null;
  const ready = rows.filter((x) => !x.problem);
  const folds = rows.length > 1;
  // One by one: each takes a few seconds in Google.
  const add = async (list) => {
    setErrors({});
    let added = 0;
    for (const { p } of list) {
      setBusy(p.id);
      try { replaceProject((await addMonth(p, month)).project); added++; } catch (e) { setErrors((x) => ({ ...x, [p.id]: e.message })); setOpen(true); }
    }
    setBusy("");
    if (added) toast.success(added === 1 && list.length === 1 ? `${label} added to ${list[0].p.name}` : `${label} added to ${plural(added, "retainer")}`);
  };
  return (
    <section aria-label="Monthly retainers" className="mx-4 mt-3 rounded-lg border bg-card px-3 py-1 text-sm">
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
        <CalendarPlus aria-hidden className="size-5 shrink-0" />
        <p className="min-w-0 flex-1 font-medium max-sm:min-w-48">{label} {starts(daysToMonth(month, today))}. {folds ? `${rows.length} retainers don't` : `${rows[0].p.name} doesn't`} have it yet.</p>
        {folds && (
          <Button variant="outline" size="sm" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
            {open ? "Hide details" : "See details"}
            <ChevronDown aria-hidden className={cn("transition-transform motion-reduce:transition-none", open && "rotate-180")} />
          </Button>
        )}
        {folds && ready.length > 1 && <Button size="sm" disabled={Boolean(busy)} onClick={() => add(ready)}>{busy ? "Adding..." : ready.length === rows.length ? `Add to all ${ready.length}` : `Add to ${ready.length} of them`}</Button>}
      </div>
      <ul id={listId} hidden={folds && !open} className={cn("grid gap-1 pl-8 [&[hidden]]:hidden", folds && "mt-2 border-t pt-2 pl-0")}>
        {rows.map(({ p, problem }) => (
          <li key={p.id} className="flex min-h-7 items-center justify-between gap-4">
            <span className="min-w-0 text-muted-foreground wrap-anywhere">
              <Link href={`/projects/${p.id}`} className="text-foreground hover:underline">{p.name}</Link>{p.client && `, ${p.client}`}. {errors[p.id] || (problem ? `${problem}.` : p.monthly.map((x) => x.name).join(", "))}
            </span>
            {problem
              ? <Button asChild variant="outline" size="xs" className="shrink-0"><Link href={`/projects/${p.id}?settings=1`}>Pick lists</Link></Button>
              : <Button variant="outline" size="xs" className="shrink-0" disabled={Boolean(busy)} onClick={() => add([{ p }])}>{busy === p.id ? "Adding..." : "Add month"}</Button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
