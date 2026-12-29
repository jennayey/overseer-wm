import { ImportForm } from "@/components/import-form"
import { PageHead, withData } from "@/components/shell"
import { listAudits } from "@/lib/server/store"

export const metadata = { title: "Import · Supertool" }

export default async function ImportPage() {
  return (
    <>
      <PageHead title="Import old data" text="Brings the audits, proposals, case studies, partners and industries of the original Supertool into Overseer." />
      {await withData(listAudits, (audits) => (
        <ImportForm existing={audits.length} />
      ))}
    </>
  )
}
