/**
 * Shared check output. Every check in this package returns findings in this one shape,
 * so Seekr and Supertool run the same checks and each shows them in its own report.
 */

export type Severity = "critical" | "warning" | "info"
export type Category = "links" | "content" | "style" | "accessibility" | "seo" | "errors"

export interface CheckFinding {
  /** Stable id of the rule, such as "seo-title-missing". */
  rule: string
  title: string
  category: Category
  severity: Severity
  message: string
  fix?: string
  selector?: string
  snippet?: string
}

/** What a page tells us about itself, collected in the browser. */
export interface PageMeta {
  url: string
  title: string
  lang: string
  /** Every <meta name|property=...> on the page, keyed in lower case, first value wins. */
  meta: Record<string, string>
  canonical: string | null
  h1: { text: string; selector: string }[]
  /** schema.org @type values from JSON-LD blocks. */
  jsonLdTypes: string[]
}
