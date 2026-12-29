"use client"

import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react"
import { Button } from "@overseer/ui/button"
import { pageWindow, type usePages } from "./pages.ts"

/** Row count on the left, page buttons on the right, under a list table. */
export function ListPagination({ pages: p, noun }: { pages: Omit<ReturnType<typeof usePages>, "shown">; noun: [one: string, many: string] }) {
  const { pages, before, after } = pageWindow(p.page, p.total)
  const gap = (
    <span className="grid size-8 place-items-center" aria-hidden>
      <Ellipsis className="size-4" />
    </span>
  )
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground" role="status">
        {p.total > 1 ? `${p.from + 1} to ${Math.min(p.from + p.shownCount, p.count)} of ` : ""}
        {p.count} {p.count === 1 ? noun[0] : noun[1]}
      </span>
      {p.total > 1 && (
        <nav aria-label="Pages" className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" disabled={p.page === 1} onClick={() => p.setPage(p.page - 1)}>
            <ChevronLeft />
            Previous
          </Button>
          {before && gap}
          {pages.map((n) => (
            <Button key={n} variant={n === p.page ? "outline" : "ghost"} size="icon-sm" aria-label={`Page ${n}`} aria-current={n === p.page ? "page" : undefined} onClick={() => p.setPage(n)}>
              {n}
            </Button>
          ))}
          {after && gap}
          <Button variant="secondary" size="sm" disabled={p.page === p.total} onClick={() => p.setPage(p.page + 1)}>
            Next
            <ChevronRight />
          </Button>
        </nav>
      )}
    </div>
  )
}
