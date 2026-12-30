import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { MissingSettings } from "@overseer/settings/missing-settings"
import { Toaster } from "@overseer/ui/sonner"
import { DownloadProvider } from "@/components/download-provider"
import { SiteHeader } from "@/components/site-header"
import { ScanProvider } from "@/components/scan-provider"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

export const metadata: Metadata = { title: "Supertool · Overseer" }

// Every screen shows live data from the database.
export const dynamic = "force-dynamic"

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <DownloadProvider>
          <ScanProvider>
            <SiteHeader />
            <MissingSettings app="supertool" />
            <main className="w-full flex-1 px-4 pt-8 pb-16 sm:px-8">{children}</main>
          </ScanProvider>
        </DownloadProvider>
        <Toaster />
      </body>
    </html>
  )
}
