import { ImportForm } from "@/components/import-form"
import { Centered, PageHead, withData } from "@/components/shell"
import { listAudits } from "@/lib/server/store"

export const metadata = { title: "Import · Audits and Proposals" }

export default async function ImportPage() {
  return (
    <Centered>
      <PageHead title="Import old data" text="Brings the audits, proposals, case studies, partners and industries of the original Supertool into Overseer." />
      {await withData(listAudits, (audits) => (
        <ImportForm existing={audits.length} />
      ))}
    </Centered>
  )
}
