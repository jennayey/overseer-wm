import { CaseLibrary } from "@/components/case-library"
import { PageHead, withData } from "@/components/shell"
import { listCases } from "@/lib/server/store"

export const metadata = { title: "Case studies · Supertool" }

export default async function CasesPage() {
  return (
    <>
      <PageHead title="Case studies" text="The library proposals pick from. A proposal keeps its own copy, so changes here don't touch proposals already made." />
      {await withData(listCases, (cases) => (
        <CaseLibrary cases={cases} />
      ))}
    </>
  )
}
