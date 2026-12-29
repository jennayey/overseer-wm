import { fetchPageSpeed, type Strategy } from "@overseer/checks/psi"
import { psiSide } from "@/lib/audit/merge"
import { answer, apiKey, checkId, readBody } from "@/lib/server/http"
import { needAudit } from "@/lib/server/store"

export const maxDuration = 120

/** Google PageSpeed for the home page. Works without a key, at a low daily limit. */
export const POST = (request: Request) =>
  answer(async () => {
    const audit = await needAudit(checkId((await readBody(request)).id))
    const key = await apiKey("psi_api_key")
    const errors: string[] = []
    const run = (strategy: Strategy) =>
      fetchPageSpeed(audit.url, strategy, key, AbortSignal.timeout(100_000)).catch((err: Error) => {
        errors.push(err.name === "TimeoutError" ? `PageSpeed took too long (${strategy}).` : err.message)
        return null
      })
    const [mobile, desktop] = await Promise.all([run("mobile"), run("desktop")])
    return { speed: mobile || desktop ? { mobile: psiSide(mobile), desktop: psiSide(desktop) } : null, error: errors[0] ?? null }
  })
