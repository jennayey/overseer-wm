import { answer, checkId, optionalId, readBody } from "@/lib/server/http"
import { needAudit, patchAudit } from "@/lib/server/store"

export const GET = (_request: Request, ctx: RouteContext<"/api/audits/[id]">) => answer(async () => ({ audit: await needAudit(checkId((await ctx.params).id)) }))

export const PATCH = (request: Request, ctx: RouteContext<"/api/audits/[id]">) =>
  answer(async () => {
    const id = checkId((await ctx.params).id)
    const b = await readBody(request)
    await patchAudit(id, {
      ...(typeof b.notes === "string" ? { notes: b.notes.slice(0, 10_000) } : {}),
      ...("partnerId" in b ? { partnerId: optionalId(b.partnerId) } : {}),
      ...("industryId" in b ? { industryId: optionalId(b.industryId) } : {}),
      ...("listId" in b ? { listId: optionalId(b.listId) } : {}),
    })
  })
