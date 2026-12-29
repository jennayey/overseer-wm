import Link from "next/link"
import { PageTitle } from "@overseer/ui/page-title"
import { AuditList } from "@/components/audit-list"
import { withData } from "@/components/shell"
import { listAudits, listIndustries, listLists, listPartners } from "@/lib/server/store"

export const metadata = { title: "My scans · Supertool" }

export default async function ScansPage() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageTitle title="My scans">
        <Link href="/proposals">Proposals</Link>
      </PageTitle>
      {await withData(
        () => Promise.all([listAudits(), listLists(), listPartners(), listIndustries()]),
        ([audits, lists, partners, industries]) => (
          <AuditList audits={audits} lists={lists} partners={partners.map(({ id, name }) => ({ id, name }))} industries={industries.map(({ id, name }) => ({ id, name }))} />
        ),
      )}
    </div>
  )
}
