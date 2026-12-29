import Link from "next/link"
import { ChecklistSettings } from "@/components/checklist-settings"
import { PageHead, withData } from "@/components/shell"
import { getChecklist, listIndustries } from "@/lib/server/store"

export const metadata = { title: "Checklist · Supertool" }

export default async function ChecklistPage() {
  return (
    <>
      <PageHead
        title="Checklist"
        text={
          <>
            What every audit checks. An industry adds its own checks on top.{" "}
            <Link href="/import" className="underline underline-offset-4">
              Import old data
            </Link>
          </>
        }
      />
      {await withData(
        () => Promise.all([getChecklist(), listIndustries()]),
        ([items, industries]) => (
          <ChecklistSettings items={items} industries={industries} />
        ),
      )}
    </>
  )
}
