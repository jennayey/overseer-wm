import { ProposalList } from "@/components/proposal-list"
import { PageHead, withData } from "@/components/shell"
import { listProposals } from "@/lib/server/store"

export const metadata = { title: "Proposals · Supertool" }

export default async function ProposalsPage() {
  return (
    <>
      <PageHead title="Proposals" text="Audit proposals start from an audit. The other two start here." />
      {await withData(listProposals, (proposals) => (
        <ProposalList proposals={proposals} />
      ))}
    </>
  )
}
