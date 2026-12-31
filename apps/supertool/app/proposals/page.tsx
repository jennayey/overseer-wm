import { PageTitle } from "@overseer/ui/page-title"
import { ProposalList } from "@/components/proposal-list"
import { withData } from "@/components/shell"
import { listProposals } from "@/lib/server/store"

export const metadata = { title: "Proposals · Audits and Proposals" }

export default async function ProposalsPage() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <PageTitle title="Proposals" />
      {await withData(listProposals, (proposals) => (
        <ProposalList proposals={proposals} />
      ))}
    </div>
  )
}
