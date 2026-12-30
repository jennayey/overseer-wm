import type { CaseStudy, CaseType } from "@overseer/supertool-kit/proposals/types.ts"

const text = (v: unknown, max: number) => String(v ?? "").slice(0, max)
const list = (v: unknown, max: number): Record<string, unknown>[] => (Array.isArray(v) ? v.slice(0, max).map((x) => (x && typeof x === "object" ? x : {})) : [])
const image = (v: unknown) => (typeof v === "string" && /^[\w-]{1,80}$/.test(v) ? v : null)

/** Accepts a posted, saved or imported case study and keeps only known, size-limited parts. */
export function cleanCase(input: unknown): CaseStudy {
  const b = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
  return {
    type: (["website", "ads", "organic"] as CaseType[]).find((t) => t === b.type) ?? "website",
    name: text(b.name, 200).trim(),
    meta: text(b.meta, 300),
    beforeImage: image(b.beforeImage),
    afterImage: image(b.afterImage),
    beforeLabel: text(b.beforeLabel || "BEFORE", 60),
    afterLabel: text(b.afterLabel || "AFTER", 60),
    metrics: list(b.metrics, 8).map((m) => ({ label: text(m.label, 80), value: text(m.value, 40), change: text(m.change, 20), from: text(m.from, 80) })),
    testimonial: text(b.testimonial, 1000),
    description: text(b.description, 2000),
    contentImage1: image(b.contentImage1),
    contentImage2: image(b.contentImage2),
    stats: list(b.stats, 10).map((s) => ({ label: text(s.label, 80), value: text(s.value, 40), sub: text(s.sub, 120), show: s.show !== false })),
    campaigns: list(b.campaigns, 6).map((c) => {
      const r = (c.result && typeof c.result === "object" ? c.result : {}) as Record<string, unknown>
      return {
        variant: c.variant === "after" ? "after" : "before",
        label: text(c.label, 120),
        period: text(c.period, 120),
        stats: list(c.stats, 6).map((s) => ({ label: text(s.label, 40), value: text(s.value, 40) })),
        result: { label: text(r.label, 80), value: text(r.value, 40), sublabel: text(r.sublabel, 120), cost: text(r.cost, 40), costLabel: text(r.costLabel, 60) },
      }
    }),
  }
}
