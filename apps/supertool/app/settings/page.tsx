import { SupertoolSettings } from "@overseer/supertool-kit/settings.tsx"
import { PageTitle } from "@overseer/ui/page-title"
import { getSettings } from "@/lib/server/store"

export const metadata = { title: "Settings · Audits and Proposals" }

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { tab } = await searchParams
  // When this fails, the screen asks again and shows the reason.
  const data = await getSettings().catch(() => null)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageTitle title="Settings" />
      <SupertoolSettings data={data} initial={typeof tab === "string" ? tab : null} />
    </div>
  )
}
