import { useRef } from "react"

/**
 * Puts the keyboard back where it was when a dialog closes. Radix only does that for a dialog with its
 * own trigger button, and most of ours are opened by state.
 */
export function useReturnFocus() {
  const from = useRef<Element | null>(null)
  return {
    onOpenAutoFocus: () => {
      from.current = document.activeElement
    },
    onCloseAutoFocus: (e: Event) => {
      const before = from.current
      if (!(before instanceof HTMLElement) || before === document.body || !before.isConnected) return
      e.preventDefault()
      before.focus()
    },
  }
}
