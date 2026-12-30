"use client"

import dynamic from "next/dynamic"

/**
 * Each app's own settings, the same screens the app shows. They save through that app's API on the
 * shared domain, so a change here and a change there are the same change. Loaded when first opened.
 */
const loading = () => <p className="text-sm text-muted-foreground">Loading…</p>
const Seekr = dynamic(() => import("@overseer/seekr-kit/settings.tsx").then((m) => m.SeekrSettings), { loading })
const Supertool = dynamic(() => import("@overseer/supertool-kit/settings.tsx").then((m) => m.SupertoolSettings), { loading })
const Dashboard = dynamic(() => import("@overseer/dashboard-kit/settings.js").then((m) => m.EmbeddedDashboardSettings), { loading })

export const SeekrTab = ({ section }: { section: string | null }) => <Seekr embedded initial={section} />
export const SupertoolTab = ({ section }: { section: string | null }) => <Supertool embedded initial={section} />
export const DashboardTab = ({ section }: { section: string | null }) => <Dashboard initial={section} />
