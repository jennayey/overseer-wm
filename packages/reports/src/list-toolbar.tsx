"use client"

import type { ReactNode } from "react"
import { Search, SlidersVertical, X } from "lucide-react"
import { Button } from "@overseer/ui/button"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@overseer/ui/popover"
import { Select } from "@overseer/ui/select"
import { Separator } from "@overseer/ui/separator"

export interface ListFilter {
  id: string
  label: string
  /** Empty when the filter is off. */
  value: string
  options: [value: string, label: string][]
  /** What the list shows with the filter off. */
  any?: string
}

/** Search, a Filters popover, and one removable chip per filter in use. Sits above a list table. */
export function ListToolbar({
  search = "",
  onSearch,
  placeholder = "",
  filters = [],
  onFilter = () => {},
  onReset,
  children,
}: {
  search?: string
  /** Left out, there is no search field. */
  onSearch?: (value: string) => void
  placeholder?: string
  /** Without filters there is only the search field. */
  filters?: ListFilter[]
  onFilter?: (id: string, value: string) => void
  onReset?: () => void
  /** Extra buttons on the right. */
  children?: ReactNode
}) {
  const active = filters.filter((f) => f.value)
  return (
    <div className="flex flex-wrap items-center gap-2">
      {onSearch && (
      <div className="relative mr-2 w-full sm:w-80">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" aria-label={placeholder} placeholder={placeholder} value={search} onChange={(e) => onSearch(e.target.value)} className="h-7 pl-8" />
      </div>
      )}
      {filters.length > 0 && (
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            Filters
            <SlidersVertical />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="grid gap-3">
          {filters.map((f) => (
            <div key={f.id} className="grid gap-1.5">
              <Label htmlFor={`filter-${f.id}`}>{f.label}</Label>
              <Select id={`filter-${f.id}`} value={f.value} onChange={(e) => onFilter(f.id, e.target.value)} className="w-full">
                <option value="">{f.any ?? "Any"}</option>
                {f.options.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
          ))}
        </PopoverContent>
      </Popover>
      )}
      {active.length > 0 && (
        <>
          <Button size="sm" onClick={onReset}>
            Reset Filters
          </Button>
          <Separator orientation="vertical" className="mx-4 h-4! max-sm:hidden" />
          {active.map((f) => {
            const text = f.options.find(([v]) => v === f.value)?.[1] ?? f.value
            return (
              <button
                key={f.id}
                type="button"
                aria-label={`Remove filter ${f.label}: ${text}`}
                title={`${f.label}: ${text}`}
                onClick={() => onFilter(f.id, "")}
                className="inline-flex max-w-60 items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium outline-none hover:bg-secondary/70 focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className="truncate">{text}</span>
                <X aria-hidden className="size-3 shrink-0" />
              </button>
            )
          })}
        </>
      )}
      {children && <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}
