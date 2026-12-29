"use client"

import { type ReactNode, useId } from "react"
import { X } from "lucide-react"
import { Button } from "@overseer/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@overseer/ui/dialog"
import { Switch } from "@overseer/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@overseer/ui/tabs"

export interface ScanSwitch {
  id: string
  label: string
  description: string
  on: boolean
}

/** One line of the panel: a name and description, with its control on the right. */
export function SettingRow({ label, description, htmlFor, children }: { label: string; description?: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6">
      <div className="grid min-w-0 gap-0.5 text-sm">
        <label htmlFor={htmlFor} className="font-medium">
          {label}
        </label>
        {description && (
          <p id={`${htmlFor}-text`} className="text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {children}
    </div>
  )
}

/** What this one scan runs. It never changes the team's defaults. */
export function ScanSettings({
  open,
  onOpenChange,
  modules,
  checklist,
  extra,
  onToggle,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  modules: ScanSwitch[]
  checklist: ScanSwitch[]
  /** SettingRows above the modules. */
  extra?: ReactNode
  onToggle: (tab: "modules" | "checklist", id: string, on: boolean) => void
}) {
  const base = useId()
  const switches = (tab: "modules" | "checklist", items: ScanSwitch[]) =>
    items.map((s) => {
      const id = `${base}-${tab}-${s.id}`
      return (
        <SettingRow key={s.id} label={s.label} description={s.description} htmlFor={id}>
          <Switch id={id} aria-describedby={`${id}-text`} checked={s.on} onCheckedChange={(on) => onToggle(tab, s.id, on)} />
        </SettingRow>
      )
    })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(44rem,calc(100dvh-2rem))] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-[430px]">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <DialogTitle className="text-base">Scan settings</DialogTitle>
          <DialogClose asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Close">
              <X />
            </Button>
          </DialogClose>
        </div>
        <DialogDescription className="sr-only">These settings are for this scan only.</DialogDescription>
        <Tabs defaultValue="modules" className="min-h-0 gap-0">
          <div className="px-4 pt-4 pb-2">
            <TabsList>
              <TabsTrigger value="modules">Modules</TabsTrigger>
              <TabsTrigger value="checklist">Checklist</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="modules" className="grid min-h-0 content-start gap-5 overflow-y-auto px-4 pt-3 pb-5">
            {extra}
            {switches("modules", modules)}
          </TabsContent>
          <TabsContent value="checklist" className="grid min-h-0 content-start gap-5 overflow-y-auto px-4 pt-3 pb-5">
            {switches("checklist", checklist)}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
