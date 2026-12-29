import { isPrivateHost, normalizeInputUrl } from "@overseer/browser/url-guard"
import { parseUrlList } from "@overseer/crawl/queue"

/** Reads the website box of a new scan: full addresses without repeats, and the words that are not one. */
export function readUrls(text: string): { valid: string[]; invalid: string[] } {
  const valid = new Set<string>()
  const invalid: string[] = []
  for (const raw of parseUrlList(text)) {
    try {
      const url = normalizeInputUrl(raw)
      if (!url.hostname.includes(".") && !isPrivateHost(url.hostname)) throw new Error("Not a website address")
      valid.add(url.href)
    } catch {
      invalid.push(raw)
    }
  }
  return { valid: [...valid], invalid }
}
