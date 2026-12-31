import { ProposalBuilder } from "@/components/proposal-builder"
import { withData } from "@/components/shell"
import { apiKey, checkId } from "@/lib/server/http"
import { getProposal, listCases, proposalContext } from "@/lib/server/store"

export const metadata = { title: "Proposal · Audits and Proposals" }

export default async function ProposalPage({ params, searchParams }: PageProps<"/proposals/[id]">) {
  const { id } = await params
  const isNew = (await searchParams).new === "1"
  return withData(
    async () => {
      const proposal = await getProposal(checkId(id))
      const [context, cases, key] = await Promise.all([proposalContext(proposal), listCases(), apiKey("gemini_api_key")])
      return { proposal, context, cases, hasAi: !!key }
    },
    ({ proposal, context, cases, hasAi }) => (
      <ProposalBuilder key={proposal.id} proposal={proposal} site={context.site} partners={context.partners} cases={cases} hasAi={hasAi} isNew={isNew} />
    ),
  )
}
