"use client"

import { GlobalSettings } from "@overseer/settings/api-keys"
import { SettingsTabs } from "@overseer/ui/settings-tabs"
import { Keywords } from "./keywords.tsx"
import { ScanDefaultsTab } from "./scan-defaults.tsx"

/**
 * Seekr's settings. The home app's settings page shows them too (`embedded`), without the Global tab,
 * because that page already has the shared keys.
 */
export function SeekrSettings({ initial, embedded = false }: { initial?: string | null; embedded?: boolean }) {
  return (
    <SettingsTabs
      initial={initial}
      nested={embedded}
      tabs={[
        { id: "defaults", label: "Scan defaults", content: <ScanDefaultsTab /> },
        { id: "keywords", label: "Keywords", content: <Keywords /> },
        ...(embedded ? [] : [{ id: "global", label: "Global", content: <GlobalSettings /> }]),
      ]}
    />
  )
}
