import { answer, checkId } from "@/lib/server/http"
import { deleteList } from "@/lib/server/store"

/** Removes the list. Its audits stay, without a list. */
export const DELETE = (_request: Request, ctx: RouteContext<"/api/lists/[id]">) => answer(async () => deleteList(checkId((await ctx.params).id)))
