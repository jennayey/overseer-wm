import { answer, checkId, readBody } from "@/lib/server/http"
import { putIndustry } from "@/lib/server/inputs"
import { deleteRow } from "@/lib/server/store"

export const PUT = (request: Request, ctx: RouteContext<"/api/industries/[id]">) =>
  answer(async () => ({ id: await putIndustry(checkId((await ctx.params).id), await readBody(request)) }))

export const DELETE = (_request: Request, ctx: RouteContext<"/api/industries/[id]">) => answer(async () => deleteRow("industries", checkId((await ctx.params).id)))
