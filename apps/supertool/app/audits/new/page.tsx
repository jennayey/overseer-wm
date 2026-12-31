import { NewAudit } from "@/components/new-audit"
import { withData } from "@/components/shell"
import { getChecklist, listIndustries, listLists, listPartners } from "@/lib/server/store"

export const metadata = { title: "New scan · Audits and Proposals" }

export default async function NewScanPage() {
  return withData(
    () => Promise.all([listLists(), listPartners(), listIndustries(), getChecklist()]),
    ([lists, partners, industries, checklist]) => (
      <NewAudit lists={lists} partners={partners.map(({ id, name }) => ({ id, name }))} industries={industries.map(({ id, name, items }) => ({ id, name, items }))} checklist={checklist} />
    ),
  )
}
