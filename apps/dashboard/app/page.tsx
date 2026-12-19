import { SuiteHeader } from "@overseer/ui/suite-header"

export default function Page() {
  return (
    <>
      <SuiteHeader current="dashboard" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Rover-Dashboard</h1>
        <p className="mt-1 text-muted-foreground">Rover-Dashboard moves in here in phase 4.</p>
      </main>
    </>
  )
}
