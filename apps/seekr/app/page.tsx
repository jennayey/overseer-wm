import { SuiteHeader } from "@overseer/ui/suite-header"

export default function Page() {
  return (
    <>
      <SuiteHeader current="seekr" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Seekr</h1>
        <p className="mt-1 text-muted-foreground">Seekr moves in here in phase 2.</p>
      </main>
    </>
  )
}
