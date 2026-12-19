/**
 * Seekr is served under /seekr on the shared Overseer domain (see next.config.ts).
 * <Link> and router.push add this automatically; fetch() and copied links do not, so use these.
 */
export const BASE_PATH = "/seekr"

/** "/api/scans" becomes "/seekr/api/scans". */
export function apiUrl(path: string): string {
  return `${BASE_PATH}${path}`
}
