// Rules for editing the checklists in Settings, used by the server and the screens.
//
//   * A new item is also added to current projects that use the list.
//   * A deleted or renamed item only affects new projects.
//   * A retainer that repeats the list gets every change from the next month it adds.

const low = (x) => String(x ?? "").trim().toLowerCase();

// Default lines that named Webflow before websites could be on another platform.
// Saved lists still hold them. Only an exact match is changed, so an edited line stays.
const GENERIC = {
  "Set up Webflow project and site plan": "Set up the website project and site plan",
  "[SAMPLE] Set up Webflow project and site plan": "[SAMPLE] Set up the website project and site plan",
  "Build the website (Webflow by default)": "Build the website",
  "Build: Build the website (Webflow by default)": "Build: Build the website",
};

export function genericSteps(settings) {
  const fix = (tasks) => tasks.map((t) => (Object.hasOwn(GENERIC, t) ? GENERIC[t] : t));
  return {
    ...settings,
    lists: settings.lists.map((l) => ({ ...l, tasks: fix(l.tasks), ...(l.types ? { types: l.types.map((t) => ({ ...t, tasks: fix(t.tasks) })) } : {}) })),
  };
}

// ---------- the editor's rows ----------

let lastKey = 0;
/** `was` is the saved text or name. It is what tells a renamed item from a new one. */
export const newRow = (text = "") => ({ key: ++lastKey, text, was: null });
const savedRow = (text) => ({ key: ++lastKey, text, was: text });

/** Saved lists as editor rows. Every list has parts: its types, or one part without a name. */
export function toDraft(lists) {
  return lists.map((l) => ({
    key: ++lastKey, name: l.name, was: l.name, typed: Boolean(l.types?.length),
    parts: (l.types?.length ? l.types : [{ name: "", tasks: l.tasks }])
      .map((t) => ({ key: ++lastKey, name: t.name, was: t.name, items: t.tasks.map(savedRow) })),
  }));
}

export const newPart = () => ({ key: ++lastKey, name: "", was: null, items: [] });
export const newList = () => ({ key: ++lastKey, name: "", was: null, typed: false, parts: [newPart()] });

const texts = (part) => part.items.map((r) => r.text.trim()).filter(Boolean);

/** Editor rows as the lists the server saves. */
export function fromDraft(draft) {
  return draft.map((l) => (l.typed
    ? { name: l.name, types: l.parts.map((p) => ({ name: p.name, tasks: texts(p) })) }
    : { name: l.name, tasks: texts(l.parts[0]) }));
}

const label = (list, type) => (type ? `${list}: ${type}` : list);

/** What saving the draft would change, compared with the saved lists. */
export function draftChanges(savedLists, draft) {
  const out = { added: [], deleted: [], removed: [], renamed: [] };
  for (const s of savedLists) {
    const list = draft.find((l) => l.was === s.name);
    if (!list || !list.name.trim()) { out.removed.push(s.name); continue; }
    if (list.name.trim() !== s.name) out.renamed.push({ from: s.name, to: list.name.trim() });
    for (const t of s.types?.length ? s.types : [{ name: "", tasks: s.tasks }]) {
      const part = list.parts.find((p) => p.was === t.name);
      if (!part || (list.typed && !part.name.trim())) { out.removed.push(label(s.name, t.name)); continue; }
      if (part.name.trim() !== t.name) out.renamed.push({ from: label(s.name, t.name), to: label(list.name.trim(), part.name.trim()) });
      const before = new Set(t.tasks.map(low));
      const rows = part.items.filter((r) => r.text.trim());
      const now = new Set(rows.map((r) => low(r.text)));
      const kept = new Set(rows.filter((r) => r.was !== null).map((r) => low(r.was)));
      const steps = rows.filter((r) => r.was === null && !before.has(low(r.text))).map((r) => r.text.trim());
      if (steps.length) out.added.push({ list: list.name.trim(), type: part.name.trim(), steps });
      const gone = t.tasks.filter((x) => !kept.has(low(x)) && !now.has(low(x)));
      if (gone.length) out.deleted.push({ list: s.name, type: t.name, steps: gone });
    }
  }
  return out;
}

// ---------- current projects ----------

/**
 * The new items each current project is missing: [{ project, items: [{ category, names }] }].
 * Finished projects are skipped, and so is an item the project's list already has.
 * A project with no type saved counts as the list's first type.
 */
export function missingItems(projects, lists, added) {
  return projects.filter((p) => p.status !== "done").map((project) => {
    const items = [];
    for (const a of added) {
      const list = lists.find((l) => low(l.name) === low(a.list));
      const category = list && project.categories.find((c) => low(c.name) === low(list.name));
      if (!category) continue;
      if (list.types?.length && low(category.type || list.types[0].name) !== low(a.type)) continue;
      const have = new Set(project.tasks.filter((t) => !t.month && t.category === category.name).map((t) => low(t.name)));
      const names = a.steps.filter((s) => !have.has(low(s)) && have.add(low(s)));
      if (names.length) items.push({ category: category.name, names });
    }
    return { project, items };
  }).filter((x) => x.items.length);
}

/** Retainers that repeat a list whose name (or type) the save removes or renames: they have to pick it again. */
export function retainersLosing(projects, { removed, renamed }) {
  const names = new Set([...removed, ...renamed.map((x) => x.from)].map(low));
  return projects.filter((p) => p.retainer && p.status !== "done" && p.monthly.some((m) => names.has(low(m.name)) || (m.type && names.has(low(label(m.name, m.type))))));
}
