"use client"

import { useCallback, useEffect, useLayoutEffect, useRef } from "react"
import { toast } from "@overseer/ui/sonner"
import { uploadImage } from "./client.ts"
import { previewFontFaces } from "./fonts.ts"
import { applyEdit, type EditTarget, setByPath } from "./proposals/edit.ts"
import { paginatePages } from "./proposals/paginate.ts"
import { REPORT_CSS } from "./proposals/report-css.ts"

const BASE_CSS = `*{margin:0;padding:0;box-sizing:border-box}:host{display:block;font-family:Inter,sans-serif;line-height:normal}
.rpt-preview-wrapper{gap:24px;padding:24px 0;background:#f4f4f5}
.rpt-editable{cursor:text}.rpt-editable:hover{outline:1px dashed #a1a1aa;outline-offset:2px}.rpt-editable:focus{outline:2px solid #18181b;outline-offset:2px}`

const editableOf = (target: EventTarget | null) => (target as HTMLElement | null)?.closest?.<HTMLElement>("[data-edit-type]") ?? null

/** The text of an edited element. innerText would return "BOOK" for text that CSS shows in capitals. */
function readText(el: HTMLElement): string {
  const copy = el.cloneNode(true) as HTMLElement
  copy.querySelectorAll("br").forEach((br) => br.replaceWith("\n"))
  return (copy.textContent ?? "").replace(/\u00a0/g, " ").trim()
}

type Fields = Record<string, unknown>

/**
 * The live preview: the same pages as the PDF, in a shadow root so the app's styles and the
 * proposal's styles can't affect each other. Click text to change it.
 */
export function ProposalPreview({ pages, defaults, onFields }: { pages: string[]; defaults: Record<string, string>; onFields?: (change: (fields: Fields) => Fields) => void }) {
  const host = useRef<HTMLDivElement>(null)
  const root = useRef<ShadowRoot | null>(null)
  const latest = useRef({ pages, defaults, onFields })
  const drawn = useRef("")
  useLayoutEffect(() => {
    latest.current = { pages, defaults, onFields }
  })

  const draw = useCallback(() => {
    const shadow = root.current
    if (!shadow || !host.current) return
    const html = latest.current.pages.join("\n")
    // Never replace the page under someone who is typing in it.
    if (html === drawn.current || editableOf(shadow.activeElement)) return
    drawn.current = html
    const wrapper = shadow.querySelector<HTMLElement>(".rpt-preview-wrapper")!
    wrapper.style.zoom = "1"
    wrapper.innerHTML = html
    if (!latest.current.onFields) wrapper.querySelectorAll("[contenteditable]").forEach((e) => e.removeAttribute("contenteditable"))
    paginatePages(wrapper)
    wrapper.style.zoom = String(Math.min(1, host.current.clientWidth / 840))
  }, [])

  useEffect(() => {
    const el = host.current!
    const style = document.createElement("style")
    // @font-face only works in the document, not in a shadow root.
    style.textContent = previewFontFaces()
    document.head.append(style)
    const shadow = (root.current = el.shadowRoot ?? el.attachShadow({ mode: "open" }))
    shadow.innerHTML = `<style>${REPORT_CSS}\n${BASE_CSS}</style><div class="rpt-preview-wrapper"></div>`
    drawn.current = ""
    draw()

    let before = ""
    const again = () => {
      drawn.current = ""
      draw()
    }
    const onFocusIn = (e: Event) => {
      const t = editableOf(e.target)
      if (t) before = readText(t)
    }
    const onFocusOut = (e: Event) => {
      const t = editableOf(e.target)
      if (!t) return
      const text = readText(t)
      const { onFields, defaults } = latest.current
      if (text !== before) {
        const target = { ...t.dataset } as EditTarget
        onFields?.((fields) => applyEdit(fields, defaults, target, text))
        before = text
        // A removed line shifts the ones after it, so the page must be drawn again before the next edit.
        if (!text) (shadow.activeElement as HTMLElement | null)?.blur()
      }
      // Once the click has settled, show changes that were held back while typing.
      setTimeout(draw)
    }
    const onKey = (event: Event) => {
      const e = event as KeyboardEvent
      const t = editableOf(e.target)
      if (!t) return
      if (e.key === "Escape") t.blur()
      if (e.key !== "Enter") return
      e.preventDefault()
      if (["textarea", "paragraph"].includes(t.dataset.editType ?? "")) document.execCommand("insertLineBreak")
      else t.blur()
    }
    const onPaste = (event: Event) => {
      const e = event as ClipboardEvent
      if (!editableOf(e.target)) return
      e.preventDefault()
      document.execCommand("insertText", false, e.clipboardData?.getData("text/plain") ?? "")
    }
    const onClick = (e: Event) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-pick-image]")
      if (!b || !latest.current.onFields) return
      const { caseId, pickImage } = b.dataset
      const input = document.createElement("input")
      input.type = "file"
      input.accept = "image/*"
      input.onchange = async () => {
        if (!input.files?.[0]) return
        try {
          const id = await uploadImage("case", input.files[0])
          latest.current.onFields?.((fields) => {
            const next = structuredClone(fields)
            setByPath(next, `caseStudies.${caseId}.${pickImage}`, id)
            return next
          })
        } catch (err) {
          toast.error((err as Error).message)
        }
      }
      input.click()
    }
    shadow.addEventListener("focusin", onFocusIn)
    shadow.addEventListener("focusout", onFocusOut)
    shadow.addEventListener("keydown", onKey)
    shadow.addEventListener("paste", onPaste)
    shadow.addEventListener("click", onClick)

    // Page breaks depend on the fonts and the width.
    let live = true
    Promise.all(["400 16px Inter", "700 16px Inter", "400 16px Mont", "700 16px Mont"].map((f) => document.fonts.load(f)))
      .catch(() => {})
      .then(() => live && again())
    const resize = new ResizeObserver(() => {
      const w = shadow.querySelector<HTMLElement>(".rpt-preview-wrapper")
      if (w) w.style.zoom = String(Math.min(1, el.clientWidth / 840))
    })
    resize.observe(el)
    return () => {
      live = false
      resize.disconnect()
      style.remove()
      shadow.removeEventListener("focusin", onFocusIn)
      shadow.removeEventListener("focusout", onFocusOut)
      shadow.removeEventListener("keydown", onKey)
      shadow.removeEventListener("paste", onPaste)
      shadow.removeEventListener("click", onClick)
    }
  }, [draw])

  useEffect(() => {
    const t = setTimeout(draw, 150)
    return () => clearTimeout(t)
  }, [pages, draw])

  return <div ref={host} role="document" aria-label="Preview" className="overflow-hidden rounded-lg border bg-card" />
}
