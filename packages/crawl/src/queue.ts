/**
 * Bulk queue (shared by Seekr and Supertool bulk scans). Runs a worker over items with a
 * fixed number at a time, in the browser or on the server, and stops cleanly on abort.
 * Each item settles on its own, so one failure does not stop the batch.
 */

export interface QueueProgress {
  done: number
  total: number
  /** Items being worked on right now. */
  running: number
}

export type Settled<R> = { ok: true; value: R } | { ok: false; error: string }

export async function runQueue<T, R>(
  items: T[],
  worker: (item: T, index: number) => Promise<R>,
  opts: { concurrency?: number; signal?: AbortSignal; onProgress?: (p: QueueProgress) => void; onResult?: (r: Settled<R>, item: T, index: number) => void } = {},
): Promise<Settled<R>[]> {
  const results: Settled<R>[] = new Array(items.length)
  const limit = Math.max(1, opts.concurrency ?? 1)
  let next = 0
  let done = 0
  let running = 0
  const report = () => opts.onProgress?.({ done, total: items.length, running })

  async function lane() {
    while (next < items.length) {
      if (opts.signal?.aborted) return
      const i = next++
      running++
      report()
      let r: Settled<R>
      try {
        r = { ok: true, value: await worker(items[i], i) }
      } catch (err) {
        r = { ok: false, error: err instanceof Error ? err.message : String(err) }
      }
      running--
      done++
      results[i] = r
      opts.onResult?.(r, items[i], i)
      report()
    }
  }
  report()
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane))
  if (opts.signal?.aborted) throw new DOMException("Stopped", "AbortError")
  return results
}

/** Splits pasted text into unique URLs, one per line (commas and spaces also work). */
export function parseUrlList(text: string): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of text.split(/[\s,]+/)) {
    const v = raw.trim()
    if (!v) continue
    const key = v.toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "")
    if (seen.has(key)) continue
    seen.add(key)
    out.push(v)
  }
  return out
}
