import "server-only"
import { isSameSite } from "@overseer/crawl/links"
import { assertPublicUrl } from "@overseer/browser/url-guard"
import type { Audit } from "./store.ts"
import { HttpError } from "./http.ts"

/** Only pages of the audited website can be opened, so an audit can't be used to load anything else. */
export function auditPage(audit: Audit, value: unknown): string {
  try {
    const url = new URL(String(value || audit.url))
    assertPublicUrl(url)
    if (isSameSite(url.href, audit.url)) return url.href
  } catch {}
  throw new HttpError(400, "That page is not part of this website.")
}
