import type { CheckResult } from "@overseer/supertool-kit/proposals/types.ts"
import type { ChecklistData } from "./types.ts"

export const resultWord = (pass: boolean | null) => (pass === true ? "Pass" : pass === false ? "Fail" : "Unsure")

export function checkGroups(audit: { checklist: ChecklistData | null }): { title: string; checks: [string, CheckResult][] }[] {
  const c = audit.checklist
  const named = (checks: Record<string, CheckResult> | null | undefined) =>
    Object.entries(checks ?? {})
      .filter(([, v]) => v && typeof v === "object")
      .map(([id, v]): [string, CheckResult] => [id, { ...v, label: v.label || id.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()) }])
  return [
    { title: "Website checks", checks: named(c?.codeChecks) },
    { title: "Visual checks, desktop", checks: named(c?.geminiDesktop) },
    { title: "Visual checks, mobile", checks: named(c?.geminiMobile) },
  ].filter((g) => g.checks.length)
}
