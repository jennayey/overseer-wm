import { toast } from "@overseer/ui/sonner"
import { apiUrl } from "./base-path.ts"

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Calls Supertool's API and returns the JSON, or throws an error with a message to show. */
export async function call<T = unknown>(path: string, opts: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(apiUrl(path), {
      method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
      headers: opts.body === undefined ? undefined : { "content-type": "application/json" },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: opts.signal,
    })
  } catch (err) {
    if (opts.signal?.aborted) throw err
    throw new ApiError("Could not reach Overseer. Check your connection.", 0)
  }
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(json?.error ?? (res.status === 504 ? "This took too long." : `Something went wrong (${res.status}).`), res.status)
  return json as T
}

/** Runs an action and shows its error as a toast. True when it worked. */
export async function attempt(work: () => Promise<unknown>, done?: string): Promise<boolean> {
  try {
    await work()
    if (done) toast.success(done)
    return true
  } catch (err) {
    toast.error(err instanceof Error ? err.message : "Something went wrong.")
    return false
  }
}

/** Downloads a file from the API; the name comes from the server. */
export async function fetchFile(path: string, signal?: AbortSignal): Promise<{ blob: Blob; name: string }> {
  const res = await fetch(apiUrl(path), { signal }).catch((err) => {
    if (signal?.aborted) throw err
    throw new ApiError("Could not reach Overseer. Check your connection.", 0)
  })
  if (!res.ok) throw new ApiError((await res.json().catch(() => null))?.error ?? `The file could not be made (${res.status}).`, res.status)
  const name = /filename\*=UTF-8''([^;]+)/.exec(res.headers.get("content-disposition") ?? "")?.[1]
  return { blob: await res.blob(), name: name ? decodeURIComponent(name) : "download" }
}

/** Shrinks a picture in the browser and uploads it. Returns its id. */
export async function uploadImage(kind: "logo" | "case" | "mockup", file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file.type)) throw new Error("Use a PNG, JPG, WebP, GIF or SVG picture.")
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode().catch(() => {
      throw new Error("This picture could not be opened.")
    })
    const w = img.naturalWidth || 1000
    const h = img.naturalHeight || 1000
    const MAX_HEIGHT = 8000
    let scale = Math.min(1, (kind === "logo" ? 800 : 1800) / w, MAX_HEIGHT / h)
    if (file.type === "image/svg+xml") scale = 800 / w
    for (let i = 0; i < 4; i++, scale *= 0.7) {
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(w * scale))
      canvas.height = Math.max(1, Math.round(h * scale))
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height)
      // Safari can't write WebP and answers with PNG, which is fine here.
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.88))
      if (!blob || blob.size > 3_900_000) continue
      const res = await fetch(apiUrl(`/api/images?kind=${kind}`), { method: "POST", headers: { "content-type": blob.type }, body: blob })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error ?? "The picture could not be uploaded.")
      return json.id
    }
    throw new Error("This picture is too large.")
  } finally {
    URL.revokeObjectURL(url)
  }
}

export const shortDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "")
