"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toHex } from "@/lib/analyze"
import type { StyleStats, ValueSample } from "@/lib/types"

function sorted(map: Record<string, ValueSample>) {
  return Object.entries(map).sort((a, b) => b[1].count - a[1].count)
}

/** Shows every color, font and spacing value found, so one-off values stand out. */
export function StyleAudit({ styles }: { styles: StyleStats }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Swatches title="Text colors" map={styles.colors} />
      <Swatches title="Background colors" map={styles.backgrounds} />
      <ValueList
        title="Font families"
        description="Rarely used families are often leftovers."
        map={styles.fonts}
        render={(v) => <span style={{ fontFamily: v }}>{v}</span>}
      />
      <ValueList title="Font sizes" map={styles.fontSizes} sortNumeric />
      <ValueList
        title="Spacing (margin, padding, gap)"
        description="Values that aren't multiples of 4px are marked."
        map={styles.spacing}
        sortNumeric
        mark={(v) => parseInt(v) % 4 !== 0}
      />
    </div>
  )
}

function Swatches({ title, map }: { title: string; map: Record<string, ValueSample> }) {
  const entries = sorted(map)
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{entries.length} distinct values</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3">
        {entries.slice(0, 60).map(([value, v]) => (
          <div key={value} className="grid w-20 gap-1 text-xs" title={`${value}\n${v.selector}`}>
            <div className="h-10 rounded-md border" style={{ background: value }} />
            <span className="font-mono">{toHex(value)}</span>
            <span className="text-muted-foreground">{v.count}×</span>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function ValueList({
  title,
  description,
  map,
  sortNumeric,
  mark,
  render,
}: {
  title: string
  description?: string
  map: Record<string, ValueSample>
  sortNumeric?: boolean
  mark?: (value: string) => boolean
  render?: (value: string) => React.ReactNode
}) {
  const entries = sortNumeric
    ? Object.entries(map).sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))
    : sorted(map)
  const max = Math.max(1, ...entries.map(([, v]) => v.count))
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>
          {entries.length} distinct values{description ? `. ${description}` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid max-h-80 gap-1.5 overflow-auto">
        {entries.map(([value, v]) => (
          <div key={value} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-3 text-sm" title={v.selector}>
            <span className="truncate font-mono text-xs">
              {render ? render(value) : value}
              {mark?.(value) && <span className="ml-1 font-sans font-semibold">*</span>}
            </span>
            <div className="h-2 rounded-full bg-muted">
              <div className="h-2 rounded-full bg-primary" style={{ width: `${(v.count / max) * 100}%` }} />
            </div>
            <span className="text-right text-xs text-muted-foreground tabular-nums">{v.count}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
