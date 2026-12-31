"use client"

import { PickMenu } from "@overseer/reports/pick-menu"
import type { Project } from "./client.ts"
import { pickerOptions } from "./picker-options.ts"

/** The gray button that lists the dashboard's projects under their clients. */
export function ProjectPicker({ projects, value, onChange, none = "No project", placeholder = "Select Project" }: {
  projects: Project[] | null
  value: string
  onChange: (id: string) => void
  none?: string
  placeholder?: string
}) {
  return (
    <PickMenu
      placeholder={placeholder}
      label="Projects by client"
      none={none}
      value={value}
      onChange={onChange}
      options={pickerOptions(projects ?? [], value)}
      edit={(icon) => (
        <a href="/dashboard">
          {icon}
          Edit in Clients and Projects
        </a>
      )}
    />
  )
}
