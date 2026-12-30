import type { ProposalData } from "@overseer/supertool-kit/proposals/types.ts"
import { answer, checkId, HttpError, readBody } from "@/lib/server/http"
import { deleteRow, saveProposal, setProposalReady } from "@/lib/server/store"

export const PATCH = (request: Request, ctx: RouteContext<"/api/proposals/[id]">) =>
  answer(async () => {
    const id = checkId((await ctx.params).id)
    const b = await readBody(request)
    if (b.data !== undefined) {
      const data = b.data as ProposalData
      if (!data || typeof data !== "object" || !data.fields || typeof data.fields !== "object" || !Array.isArray(data.selectedCases)) throw new HttpError(400, "The proposal could not be read.")
      await saveProposal(id, data)
    }
    if (typeof b.ready === "boolean") await setProposalReady(id, b.ready)
  })

export const DELETE = (_request: Request, ctx: RouteContext<"/api/proposals/[id]">) => answer(async () => deleteRow("proposals", checkId((await ctx.params).id)))
