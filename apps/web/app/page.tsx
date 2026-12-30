import { Shell } from "./header"
import { Overview } from "./overview"

export default function Home() {
  return (
    <Shell>
      <main className="w-full flex-1 px-4 pt-4 pb-10">
        <h1 className="mb-3 text-lg font-semibold tracking-tight">Overview</h1>
        <Overview />
      </main>
    </Shell>
  )
}
