"use client"

import { useCallback, useEffect, useId, useState, useSyncExternalStore } from "react"
import { ConfirmDialog } from "./confirm-dialog"

// Forms on the page with changes that aren't saved, and what waits for an answer. One of each per page,
// so a form deep inside a page and the links around it know about each other.
const changed = new Set<string>()
let waiting: (() => void) | null = null
const listeners = new Set<() => void>()

function wait(leave: (() => void) | null) {
  waiting = leave
  listeners.forEach((fn) => fn())
}

/** True while the question is showing, so a menu under it knows to stay open. */
export const askingToDiscard = () => waiting !== null

/** Runs `leave` right away, or asks first when the form with this id has unsaved changes. */
export function leaveForm(id: string, leave: () => void) {
  if (changed.has(id)) wait(leave)
  else leave()
}

// The order of plain words doesn't matter: picking a service off and on again is not a change.
const asText = (value: unknown) =>
  JSON.stringify(value, (_, v) => (Array.isArray(v) && v.every((x) => typeof x === "string") ? [...v].sort() : v)) ?? ""

/**
 * Asks before anyone loses what they changed in a form. `value` is everything the form edits. It is compared
 * with `saved`, or with what it was when the form opened. Wrap whatever closes the form in the function this
 * returns: `leave(onClose)`. A button outside the form can call `leaveForm` with the same `id`.
 *
 * Links, the back button and closing the tab are covered without more code, by UnsavedChanges in SuiteShell.
 */
export function useUnsavedChanges(value: unknown, { id, saved }: { id?: string; saved?: unknown } = {}) {
  const own = useId()
  const name = id ?? own
  const now = asText(value)
  const [first] = useState(now)
  const dirty = now !== (saved === undefined ? first : asText(saved))
  // Depends on the text too, so a form that stayed open after a discard counts again at its next change.
  useEffect(() => {
    if (!dirty) return
    changed.add(name)
    return () => void changed.delete(name)
  }, [dirty, now, name])
  return useCallback((leave: () => void) => leaveForm(name, leave), [name])
}

// The parts used here of https://developer.mozilla.org/docs/Web/API/Navigation_API. TypeScript doesn't know it yet.
type NavigateEvent = Event & { navigationType: string; destination: { key: string; sameDocument: boolean } }
type Navigation = EventTarget & { traverseTo: (key: string) => { committed: Promise<unknown>; finished: Promise<unknown> } }

/** The question itself, and what guards leaving the page. SuiteShell shows it once, for every app. */
export function UnsavedChanges() {
  const leave = useSyncExternalStore(
    (fn) => (listeners.add(fn), () => void listeners.delete(fn)),
    () => waiting,
    () => null,
  )

  useEffect(() => {
    const leavePage = (go: () => void) =>
      wait(() => {
        changed.clear()
        go()
      })
    // Reloading, closing the tab, and links to another tool. The browser asks in its own words.
    const onUnload = (e: BeforeUnloadEvent) => {
      if (changed.size) e.preventDefault()
    }
    // Runs before the app's own <Link>, which would change the page without asking.
    const onClick = (e: MouseEvent) => {
      if (!changed.size || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]")
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download") || !link.protocol.startsWith("http")) return
      if (link.origin + link.pathname + link.search === location.origin + location.pathname + location.search) return
      e.preventDefault()
      e.stopPropagation()
      leavePage(() => (link.isConnected ? link.click() : location.assign(link.href)))
    }
    // Back and forward inside an app. A browser without this API goes back without asking.
    const navigation = (window as { navigation?: Navigation }).navigation
    const onNavigate = (event: Event) => {
      const e = event as NavigateEvent
      if (!changed.size || e.navigationType !== "traverse" || !e.cancelable || !e.destination.sameDocument) return
      e.preventDefault()
      const { key } = e.destination
      leavePage(() => {
        const done = navigation!.traverseTo(key)
        // Another click can cut it short, which is fine.
        done.committed.catch(() => {})
        done.finished.catch(() => {})
      })
    }
    window.addEventListener("beforeunload", onUnload)
    document.addEventListener("click", onClick, true)
    navigation?.addEventListener("navigate", onNavigate)
    return () => {
      window.removeEventListener("beforeunload", onUnload)
      document.removeEventListener("click", onClick, true)
      navigation?.removeEventListener("navigate", onNavigate)
    }
  }, [])

  return (
    <ConfirmDialog
      open={leave !== null}
      onOpenChange={() => wait(null)}
      title="Discard unsaved changes?"
      description="You changed something here that isn't saved yet. If you leave now, those changes are lost."
      cancelLabel="Keep editing"
      confirmLabel="Discard changes"
      onConfirm={async () => {
        wait(null)
        leave?.()
      }}
    />
  )
}
