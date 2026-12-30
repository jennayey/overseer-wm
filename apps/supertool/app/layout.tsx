import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { MissingSettings } from "@overseer/settings/missing-settings"
import { Toaster } from "@overseer/ui/sonner"
import { DownloadProvider } from "@/components/download-provider"
import { SiteShell } from "@/components/site-header"
import { ScanProvider } from "@/components/scan-provider"
import { shortDate } from "@overseer/supertool-kit/client.ts"
import { listAudits, listProposals } from "@/lib/server/store"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

export const metadata: Metadata = { title: "Supertool · Overseer" }

// Every screen shows live data from the database.
export const dynamic = "force-dynamic"

/** What the dropdown in the top bar can jump to. Empty when the database doesn't answer; the page says why. */
async function switchItems() {
  try {
    const [audits, proposals] = await Promise.all([listAudits(), listProposals()])
    return {
      audits: audits.map((a) => ({ href: `/audits/${a.id}`, label: a.host.replace(/^www\./, ""), hint: a.finishedAt ? shortDate(a.finishedAt) : "" })),
      proposals: proposals.map((p) => ({ href: `/proposals/${p.id}`, label: p.title, hint: p.readyAt ? "Ready" : "Draft" })),
    }
  } catch {
    return { audits: [], proposals: [] }
  }
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <DownloadProvider>
          <ScanProvider>
            <SiteShell {...(await switchItems())}>
              <MissingSettings app="supertool" />
              <main className="w-full flex-1 px-4 pt-4 pb-10">{children}</main>
            </SiteShell>
          </ScanProvider>
        </DownloadProvider>
        <Toaster />
      </body>
    </html>
  )
}
