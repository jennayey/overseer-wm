import { fullName, type Project } from "./client.ts"

const NO_CLIENT = "No client yet"

/** Projects by client, both in A to Z order. Finished ones are left out, unless one is already picked. */
export function pickerOptions(projects: Project[], value: string) {
  return projects
    .filter((p) => p.status !== "done" || p.id === value)
    .sort((a, b) => Number(!a.client) - Number(!b.client) || a.client.localeCompare(b.client) || a.name.localeCompare(b.name))
    .map((p) => ({ id: p.id, name: p.status === "prospect" ? `${p.name} (Prospect)` : p.name, group: p.client || NO_CLIENT, full: fullName(p) }))
}
