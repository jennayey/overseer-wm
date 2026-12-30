"use client"

import { Fragment, type ReactNode } from "react"
import { Check, Pencil } from "lucide-react"
import { Button } from "@overseer/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuItemIndicator,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@overseer/ui/dropdown-menu"
import { cn } from "@overseer/ui/utils"

/** A gray button that opens a short list to pick one from, with a link to edit that list at the end. */
export function PickMenu({
  placeholder,
  label,
  none,
  value,
  onChange,
  options,
  edit,
}: {
  placeholder: string
  label: string
  /** The row that clears the choice, such as "No partner". */
  none: string
  value: string
  onChange: (id: string) => void
  /** Options that share a `group` sit together under it. `full` is the text on the button once picked. */
  options: { id: string; name: string; group?: string; full?: string }[]
  /** A link element, such as <Link href="/partners">Edit Partners</Link>. */
  edit?: (icon: ReactNode) => ReactNode
}) {
  const picked = options.find((o) => o.id === value)
  const pickedName = picked?.full ?? picked?.name
  const row = (id: string, name: string) => (
    <DropdownMenuRadioItem key={id} value={id}>
      <span className="min-w-0 truncate">{name}</span>
      <DropdownMenuItemIndicator className="ml-auto">
        <Check />
      </DropdownMenuItemIndicator>
    </DropdownMenuRadioItem>
  )
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="secondary" size="sm" aria-label={picked ? `${label}: ${pickedName}` : placeholder} title={picked?.full} className={cn(picked?.full ? "max-w-80" : "max-w-56", !picked && "text-muted-foreground")}>
          <span className="truncate">{pickedName ?? placeholder}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-72">
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((o, i) => (
            <Fragment key={o.id}>
              {o.group && o.group !== options[i - 1]?.group && <DropdownMenuLabel className="truncate pt-2 text-xs text-muted-foreground">{o.group}</DropdownMenuLabel>}
              {row(o.id, o.name)}
            </Fragment>
          ))}
          {(picked || !options.length) && row("", none)}
        </DropdownMenuRadioGroup>
        {edit && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="text-xs font-medium text-blue-600 focus:text-blue-700">
              {edit(<Pencil className="size-3!" />)}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
