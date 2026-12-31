import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@overseer/ui/sonner";
import { ScanProvider } from "@/components/scan-provider";
import { SiteShell } from "@/components/site-header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Website QA",
  description: "Paste a URL and get a QA report: dead links, typos, style inconsistencies, accessibility and SEO issues.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <ScanProvider><Suspense><SiteShell>{children}</SiteShell></Suspense></ScanProvider>
        <Toaster />
      </body>
    </html>
  );
}
