import Link from "next/link"
import { Button } from "@overseer/ui/button"
import { AuditList } from "@/components/audit-list"
import { PageHead, withData } from "@/components/shell"
import { listAudits, listIndustries, listLists, listPartners } from "@/lib/server/store"

export const metadata = { title: "Audits · Supertool" }

export default async function AuditsPage() {
  return (
    <>
      <PageHead title="Audits" text="Websites scored out of 20, with a proposal for each one.">
        <Button asChild>
          <Link href="/audits/new">New audit</Link>
        </Button>
      </PageHead>
      {await withData(
        () => Promise.all([listAudits(), listLists(), listPartners(), listIndustries()]),
        ([audits, lists, partners, industries]) => (
          <AuditList audits={audits} lists={lists} partners={partners.map(({ id, name }) => ({ id, name }))} industries={industries.map(({ id, name }) => ({ id, name }))} />
        ),
      )}
    </>
  )
}
