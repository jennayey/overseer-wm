import Link from "next/link"
import { PageTitle } from "@overseer/ui/page-title"
import { ProposalList } from "@/components/proposal-list"
import { withData } from "@/components/shell"
import { listProposals } from "@/lib/server/store"

export const metadata = { title: "Proposals · Supertool" }

export default async function ProposalsPage() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageTitle title="Proposals">
        <Link href="/" className="order-first">
          My scans
        </Link>
      </PageTitle>
      {await withData(listProposals, (proposals) => (
        <ProposalList proposals={proposals} />
      ))}
    </div>
  )
}
