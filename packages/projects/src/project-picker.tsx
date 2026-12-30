"use client"

import { PickMenu } from "@overseer/reports/pick-menu"
import type { Project } from "./client.ts"

/** The gray button that lists the dashboard's projects and prospects. */
export function ProjectPicker({ projects, value, onChange, none = "No project", placeholder = "Select Project" }: {
  projects: Project[] | null
  value: string
  onChange: (id: string) => void
  none?: string
  placeholder?: string
}) {
  // Finished projects are left out, unless one is already picked.
  const options = (projects ?? [])
    .filter((p) => p.status !== "done" || p.id === value)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => ({ id: p.id, name: p.kind === "prospect" ? `${p.name} (Prospect)` : p.name }))
  return (
    <PickMenu
      placeholder={placeholder}
      label="Projects and prospects"
      none={none}
      value={value}
      onChange={onChange}
      options={options}
      edit={(icon) => (
        <a href="/dashboard">
          {icon}
          Edit in the dashboard
        </a>
      )}
    />
  )
}
