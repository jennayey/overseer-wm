/** Supertool is served under /supertool. Links add this by themselves; fetch() and <img> do not. */
export const BASE_PATH = "/supertool"

export function apiUrl(path: string): string {
  return `${BASE_PATH}${path}`
}

/** Address of an image stored in Supertool (logo, mockup, case study picture). */
export function imgUrl(id: string): string {
  return apiUrl(`/api/images/${encodeURIComponent(id)}`)
}
