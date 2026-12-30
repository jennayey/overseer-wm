import type { ProposalType } from "@overseer/supertool-kit/proposals/types.ts"
import { answer, HttpError, optionalId, readBody } from "@/lib/server/http"
import { createProposal } from "@/lib/server/store"

export const POST = (request: Request) =>
  answer(async () => {
    const b = await readBody(request)
    if (!["audit", "website", "ads"].includes(String(b.type))) throw new HttpError(400, "Pick a proposal type.")
    return createProposal(b.type as ProposalType, optionalId(b.auditId))
  })
