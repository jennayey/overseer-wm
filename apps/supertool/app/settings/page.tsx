import Link from "next/link"
import type { ReactNode } from "react"
import { GlobalSettings } from "@overseer/settings/api-keys"
import { PageTitle } from "@overseer/ui/page-title"
import { SettingsTabs } from "@overseer/ui/settings-tabs"
import { CaseLibrary } from "@/components/case-library"
import { Industries, SharedChecklist } from "@/components/checklist-settings"
import { PartnerList } from "@/components/partner-list"
import { withData } from "@/components/shell"
import { getChecklist, listCases, listIndustries, listPartners } from "@/lib/server/store"

export const metadata = { title: "Settings · Supertool" }

const Tab = ({ text, children }: { text: ReactNode; children: ReactNode }) => (
  <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
    <p className="text-sm text-muted-foreground">{text}</p>
    {children}
  </div>
)

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { tab } = await searchParams
  const [checklist, industries, partners, cases] = await Promise.all([
    withData(getChecklist, (items) => <SharedChecklist items={items} />),
    withData(listIndustries, (rows) => <Industries industries={rows} />),
    withData(listPartners, (rows) => <PartnerList partners={rows} />),
    withData(listCases, (rows) => <CaseLibrary cases={rows} />),
  ])
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageTitle title="Settings" />
      <SettingsTabs
        initial={typeof tab === "string" ? tab : null}
        tabs={[
          {
            id: "checklist",
            label: "Checklist",
            content: (
              <Tab
                text={
                  <>
                    What every scan checks. An industry adds its own checks on top.{" "}
                    <Link href="/import" className="underline underline-offset-4 hover:text-foreground">
                      Import old data
                    </Link>
                  </>
                }
              >
                {checklist}
              </Tab>
            ),
          },
          { id: "industries", label: "Industries", content: <Tab text="Extra checks, and what the AI should know, for one kind of business.">{industries}</Tab> },
          { id: "partners", label: "Partners", content: <Tab text="The agency a proposal is sent by: its logo and colors.">{partners}</Tab> },
          {
            id: "cases",
            label: "Case studies",
            content: <Tab text="The library proposals pick from. A proposal keeps its own copy, so changes here don't touch proposals already made.">{cases}</Tab>,
          },
          { id: "global", label: "Global", content: <GlobalSettings /> },
        ]}
      />
    </div>
  )
}
