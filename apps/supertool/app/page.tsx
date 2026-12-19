import { SuiteHeader } from "@overseer/ui/suite-header"

export default function Page() {
  return (
    <>
      <SuiteHeader current="supertool" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Supertool</h1>
        <p className="mt-1 text-muted-foreground">Supertool is rebuilt here in phase 6. Until then, keep using the current Supertool.</p>
      </main>
    </>
  )
}
