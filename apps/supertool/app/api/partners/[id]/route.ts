import { answer, checkId, readBody } from "@/lib/server/http"
import { putPartner } from "@/lib/server/inputs"
import { deleteRow } from "@/lib/server/store"

export const PUT = (request: Request, ctx: RouteContext<"/api/partners/[id]">) =>
  answer(async () => ({ id: await putPartner(checkId((await ctx.params).id), await readBody(request)) }))

export const DELETE = (_request: Request, ctx: RouteContext<"/api/partners/[id]">) => answer(async () => deleteRow("partners", checkId((await ctx.params).id)))
