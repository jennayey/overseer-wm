import { NewAudit } from "@/components/new-audit"
import { PageHead, withData } from "@/components/shell"
import { listIndustries, listLists, listPartners } from "@/lib/server/store"

export const metadata = { title: "New audit · Supertool" }

export default async function NewAuditPage() {
  return (
    <>
      <PageHead title="New audit" text="Paste one website, or a whole list." />
      {await withData(
        () => Promise.all([listLists(), listPartners(), listIndustries()]),
        ([lists, partners, industries]) => (
          <NewAudit lists={lists} partners={partners.map(({ id, name }) => ({ id, name }))} industries={industries.map(({ id, name }) => ({ id, name }))} />
        ),
      )}
    </>
  )
}
