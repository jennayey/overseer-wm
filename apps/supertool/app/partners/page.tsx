import { PartnerList } from "@/components/partner-list"
import { PageHead, withData } from "@/components/shell"
import { listPartners } from "@/lib/server/store"

export const metadata = { title: "Partners · Supertool" }

export default async function PartnersPage() {
  return (
    <>
      <PageHead title="Partners" text="The agency a proposal is sent by: its logo and colors." />
      {await withData(listPartners, (partners) => (
        <PartnerList partners={partners} />
      ))}
    </>
  )
}
