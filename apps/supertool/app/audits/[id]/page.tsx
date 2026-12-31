import { AuditReport } from "@/components/audit-report"
import { Centered, withData } from "@/components/shell"
import { checkId } from "@/lib/server/http"
import { listShots } from "@/lib/server/shots"
import { listIndustries, listPartners, needAudit } from "@/lib/server/store"

export const metadata = { title: "Audit · Audits and Proposals" }

export default async function AuditPage({ params }: PageProps<"/audits/[id]">) {
  const { id } = await params
  const body = await withData(
    async () => {
      checkId(id)
      return Promise.all([needAudit(id), listShots(id), listPartners(), listIndustries()])
    },
    ([audit, shots, partners, industries]) => (
      <AuditReport key={`${audit.id}-${audit.finishedAt}`} audit={audit} shots={shots} partners={partners.map(({ id, name }) => ({ id, name }))} industries={industries.map(({ id, name }) => ({ id, name }))} />
    ),
  )
  return <Centered>{body}</Centered>
}
