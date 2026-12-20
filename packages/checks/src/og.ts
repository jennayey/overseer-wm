import type { CheckFinding } from "./types.ts"

/**
 * Open Graph and X (Twitter) card checks, shared by Seekr and Supertool.
 * Shows every value with pass or fail against the published standards:
 *   - Open Graph protocol, required tags: https://ogp.me/
 *   - Facebook images: 1200 x 630 recommended, 600 x 315 for the large preview, 200 x 200 minimum:
 *     https://developers.facebook.com/docs/sharing/webmasters/images
 *   - X cards: title up to 70 characters, description up to 200, summary_large_image at least
 *     300 x 157 and at most 4096 x 4096: https://developer.x.com/cards/markup
 */

export type OgStatus = "pass" | "fail" | "warn" | "missing"

export interface OgRow {
  tag: string
  value: string | null
  status: OgStatus
  /** The standard the value is checked against, in plain words. */
  rule: string
  note?: string
}

export interface OgImageSize {
  width: number
  height: number
}

const CARD_TYPES = ["summary", "summary_large_image", "app", "player"]

function absoluteHttp(value: string, pageUrl: string): { ok: boolean; url?: string } {
  try {
    const u = new URL(value)
    return { ok: u.protocol === "https:" || u.protocol === "http:", url: u.href }
  } catch {
    try {
      return { ok: false, url: new URL(value, pageUrl).href }
    } catch {
      return { ok: false }
    }
  }
}

/**
 * meta is every <meta> on the page keyed in lower case (property or name).
 * imageSize is og:image's real size when the scanner could load it.
 */
export function ogRows(meta: Record<string, string>, pageUrl: string, imageSize?: OgImageSize | null): OgRow[] {
  const get = (k: string) => (Object.hasOwn(meta, k) ? meta[k].trim() : null)
  const rows: OgRow[] = []
  const lengthRow = (tag: string, max: number, rule: string, required: boolean) => {
    const v = get(tag)
    if (v === null || v === "") {
      rows.push({ tag, value: v, status: required ? "missing" : "warn", rule, note: required ? "Not set" : "Not set; the og: value is used instead" })
    } else if (v.length > max) {
      rows.push({ tag, value: v, status: "warn", rule, note: `${v.length} characters, longer than ${max}, so it will be cut off` })
    } else {
      rows.push({ tag, value: v, status: "pass", rule, note: `${v.length} characters` })
    }
  }

  lengthRow("og:title", 60, "Required. Keep it under about 60 characters.", true)
  lengthRow("og:description", 160, "Recommended. Keep it under about 160 characters.", true)

  const img = get("og:image")
  if (!img) {
    rows.push({ tag: "og:image", value: img, status: "missing", rule: "Required. Absolute URL, 1200 x 630 recommended." })
  } else {
    const abs = absoluteHttp(img, pageUrl)
    if (!abs.ok) {
      rows.push({ tag: "og:image", value: img, status: "fail", rule: "Required. Absolute URL, 1200 x 630 recommended.", note: "Must be a full URL starting with https://" })
    } else if (!imageSize) {
      rows.push({ tag: "og:image", value: img, status: "warn", rule: "Required. Absolute URL, 1200 x 630 recommended.", note: "The image could not be loaded to check its size" })
    } else {
      const { width: w, height: h } = imageSize
      const ratio = w / h
      let status: OgStatus = "pass"
      let note = `${w} x ${h}`
      if (w < 200 || h < 200) {
        status = "fail"
        note += ", smaller than Facebook's 200 x 200 minimum"
      } else if (w < 600 || h < 315) {
        status = "warn"
        note += ", too small for the large preview (600 x 315)"
      } else if (w < 1200 || h < 630) {
        status = "warn"
        note += ", below the recommended 1200 x 630"
      } else if (Math.abs(ratio - 1.91) > 0.15) {
        status = "warn"
        note += `, ratio ${ratio.toFixed(2)}:1; 1.91:1 avoids cropping`
      }
      rows.push({ tag: "og:image", value: img, status, rule: "Required. Absolute URL, 1200 x 630 recommended.", note })
    }
  }

  const url = get("og:url")
  rows.push(
    url
      ? { tag: "og:url", value: url, status: absoluteHttp(url, pageUrl).ok ? "pass" : "fail", rule: "Required. The page's full canonical URL.", note: absoluteHttp(url, pageUrl).ok ? undefined : "Must be a full URL" }
      : { tag: "og:url", value: null, status: "missing", rule: "Required. The page's full canonical URL." },
  )
  const type = get("og:type")
  rows.push(type ? { tag: "og:type", value: type, status: "pass", rule: "Required. Usually \"website\" or \"article\"." } : { tag: "og:type", value: null, status: "missing", rule: "Required. Usually \"website\" or \"article\"." })

  const card = get("twitter:card")
  if (!card) rows.push({ tag: "twitter:card", value: null, status: "warn", rule: `One of ${CARD_TYPES.join(", ")}.`, note: "Not set; X shows a small summary card" })
  else rows.push({ tag: "twitter:card", value: card, status: CARD_TYPES.includes(card) ? "pass" : "fail", rule: `One of ${CARD_TYPES.join(", ")}.`, note: CARD_TYPES.includes(card) ? undefined : "Not a card type X knows" })

  lengthRow("twitter:title", 70, "Up to 70 characters (falls back to og:title).", false)
  lengthRow("twitter:description", 200, "Up to 200 characters (falls back to og:description).", false)
  if (card === "summary_large_image" && imageSize && (imageSize.width < 300 || imageSize.height < 157)) {
    rows.push({ tag: "twitter:image", value: get("twitter:image") ?? img, status: "fail", rule: "Large image cards need at least 300 x 157.", note: `${imageSize.width} x ${imageSize.height}` })
  }
  return rows
}

/** Turns the rows into findings for the report. Missing required tags are warnings. */
export function ogFindings(rows: OgRow[]): CheckFinding[] {
  const bad = rows.filter((r) => r.status === "missing" || r.status === "fail")
  const weak = rows.filter((r) => r.status === "warn" && r.value)
  const out: CheckFinding[] = []
  if (bad.length) {
    out.push({
      rule: "og-missing",
      title: "Social sharing tags are missing or invalid",
      category: "seo",
      severity: "warning",
      message: bad.map((r) => `${r.tag}: ${r.note ?? "not set"}`).join("; "),
      fix: "Set og:title, og:description, og:image (1200 x 630, full https URL), og:url and og:type.",
    })
  }
  if (weak.length) {
    out.push({
      rule: "og-weak",
      title: "Social sharing tags could be better",
      category: "seo",
      severity: "info",
      message: weak.map((r) => `${r.tag}: ${r.note}`).join("; "),
      fix: "See the Social sharing table on this page for each value and the standard.",
    })
  }
  return out
}
