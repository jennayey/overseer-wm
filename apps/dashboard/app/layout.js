import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@overseer/ui/sonner";
import { Shell } from "./_components/dashboard.js";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata = {
  title: "Rover-Dashboard · Overseer",
  description: "Projects, tasks, Drive folders, Trello cards and team workload for the Web Marketing team.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans"><Shell>{children}</Shell><Toaster /></body>
    </html>
  );
}
