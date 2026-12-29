import { answer, checkId, readBody } from "@/lib/server/http"
import { putCase } from "@/lib/server/inputs"
import { deleteRow } from "@/lib/server/store"

export const PUT = (request: Request, ctx: RouteContext<"/api/cases/[id]">) =>
  answer(async () => ({ id: await putCase(checkId((await ctx.params).id), await readBody(request)) }))

export const DELETE = (_request: Request, ctx: RouteContext<"/api/cases/[id]">) => answer(async () => deleteRow("cases", checkId((await ctx.params).id)))
