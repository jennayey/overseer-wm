import { proposalFileName } from "@/lib/proposals/render"
import { answer, checkId } from "@/lib/server/http"
import { proposalPdf, streamFile } from "@/lib/server/proposal-pdf"
import { getProposal } from "@/lib/server/store"

export const maxDuration = 90

export const GET = (_request: Request, ctx: RouteContext<"/api/proposals/[id]/pdf">) =>
  answer(async () => {
    const proposal = await getProposal(checkId((await ctx.params).id))
    return streamFile(await proposalPdf(proposal), "application/pdf", proposalFileName(proposal.type, proposal.data))
  })
