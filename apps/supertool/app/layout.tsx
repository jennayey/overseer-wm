import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Toaster } from "@overseer/ui/sonner"
import { SuiteHeader } from "@overseer/ui/suite-header"
import { Nav } from "@/components/nav"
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
        <ScanProvider>
          <SuiteHeader current="supertool">
            <Nav />
          </SuiteHeader>
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        </ScanProvider>
        <Toaster />
      </body>
    </html>
  )
}
