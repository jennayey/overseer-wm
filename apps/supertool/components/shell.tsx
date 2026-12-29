import type { ReactNode } from "react"
import { dbConfigured } from "@overseer/db"
import { HttpError } from "@/lib/server/http"

export function PageHead({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{title}</h1>
        {text && <div className="mt-1 text-sm text-muted-foreground">{text}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

/** For reports and forms, which read better in a narrower column than the lists. */
export function Centered({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-6xl">{children}</div>
}

export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed px-6 py-12 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
    </div>
  )
}

/** Loads a page's data, and shows a plain message instead of an error page when it can't. */
export async function withData<T>(load: () => Promise<T>, show: (data: T) => ReactNode): Promise<ReactNode> {
  if (!dbConfigured()) return <Notice title="No database is connected yet">In Vercel, open the Supertool project, then Storage, and connect the same Supabase database the other apps use.</Notice>
  let data: T
  try {
    data = await load()
  } catch (err) {
    if (err instanceof HttpError) return <Notice title={err.message} />
    console.error(err)
    return <Notice title="The database did not answer">Try again in a minute.</Notice>
  }
  return show(data)
}
