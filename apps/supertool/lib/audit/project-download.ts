import { strToU8, unzipSync, Zip, ZipDeflate, ZipPassThrough } from "fflate"
import { runQueue } from "@overseer/crawl/queue"
import { exportBaseName, toCsv } from "@overseer/reports/export"
import { fetchFile } from "../client.ts"
import type { Audit } from "../server/store.ts"
import { auditJson, pageNames, reportRows, seoRows, siteStructure, urlRows } from "./project-files.ts"
import { retry } from "./scan-client.ts"

/**
 * The whole project as one zip, with the folders of the original Supertool. Overseer does not keep page
 * files, so each page is opened again, one small request at a time, and the zip is built in this tab.
 */
export async function downloadProject(
  audit: Audit,
  { signal, onStep }: { signal: AbortSignal; onStep: (s: { done: number; total: number; step: string }) => void },
): Promise<{ blob: Blob; missing: number }> {
  const a = audit.audit!
  // Compressed as it goes, so a large website does not fill the browser's memory.
  const parts: Uint8Array<ArrayBuffer>[] = []
  const zip = new Zip((err, chunk) => {
    if (err) throw err
    parts.push(chunk as Uint8Array<ArrayBuffer>)
  })
  const add = (name: string, data: Uint8Array | string) => {
    const f = /\.(jpg|pdf)$/.test(name) ? new ZipPassThrough(name) : new ZipDeflate(name, { level: 6 })
    zip.add(f)
    f.push(typeof data === "string" ? strToU8(data) : data, true)
  }
  const load = (path: string) => retry(async () => new Uint8Array(await (await fetchFile(path, signal)).blob.arrayBuffer()), signal, [2_000])
  const get = (path: string) => load(`/api/audits/${audit.id}/${path}`)
  const reason = (err: unknown) => {
    if (signal.aborted) throw err
    return err instanceof Error ? err.message : "Failed"
  }
  const missing: string[] = []
  /** The picture from the scan, when it is less than 3 days old. */
  const savedShot = (url: string, viewport: string) => fetchFile(`/api/audits/${audit.id}/screenshot?viewport=${viewport}&page=${encodeURIComponent(url)}`, signal).then(async (f) => new Uint8Array(await f.blob.arrayBuffer()))

  const names = pageNames([audit.url, ...a.results.map((r) => r.url)].filter((u, i, all) => all.findIndex((v) => v.replace(/\/+$/, "") === u.replace(/\/+$/, "")) === i))
  const jobs = [...names.keys(), "mobile", "pdf", ...(audit.proposalId ? ["proposal"] : [])]
  let done = 0
  const step = (text: string) => onStep({ done, total: jobs.length, step: text })
  step("Opening the pages")

  async function shot(url: string, viewport: string, file: string, why: string) {
    try {
      add(file, await savedShot(url, viewport))
      return true
    } catch (err) {
      reason(err)
      missing.push(`${file}: ${why}`)
      return false
    }
  }

  await runQueue(
    jobs,
    async (job) => {
      if (job === "pdf") {
        const file = `reports/${exportBaseName("supertool", audit.url, audit.finishedAt ?? audit.createdAt)}.pdf`
        await get("pdf").then((d) => add(file, d), (err) => missing.push(`${file}: ${reason(err)}`))
      } else if (job === "proposal") {
        const file = `reports/${audit.host}-proposal.pdf`
        await load(`/api/proposals/${audit.proposalId}/pdf`).then((d) => add(file, d), (err) => missing.push(`${file}: ${reason(err)}`))
      } else if (job === "mobile") {
        const file = "screenshots/homepage-mobile.jpg"
        await get(`page-file?format=mobile&page=${encodeURIComponent(audit.url)}`).then((d) => add(file, d), (err) => shot(audit.url, "mobile", file, reason(err)))
      } else {
        const name = names.get(job)!
        try {
          const files = unzipSync(await get(`page-file?format=bundle&page=${encodeURIComponent(job)}`))
          add(`html/${name}.html`, files["page.html"])
          add(`mhtml/${name}.mhtml`, files["page.mhtml"])
          add(`content/${name}.txt`, files["page.txt"])
          if (files["page.jpg"]) add(`screenshots/${name}.jpg`, files["page.jpg"])
          else await shot(job, "desktop", `screenshots/${name}.jpg`, "The screenshot could not be taken.")
        } catch (err) {
          const why = reason(err)
          missing.push(`html, mhtml and content of ${job}: ${why}`)
          await shot(job, "desktop", `screenshots/${name}.jpg`, why)
        }
      }
      done++
      step(job === "pdf" ? "Saved the report" : job === "proposal" ? "Saved the proposal" : `Saved ${job === "mobile" ? "the mobile screenshot" : new URL(job).pathname}`)
    },
    { concurrency: 2, signal },
  )
  signal.throwIfAborted()

  const report = `reports/${exportBaseName("supertool", audit.url, audit.finishedAt ?? audit.createdAt)}`
  add(`${report}.csv`, toCsv(reportRows(audit)))
  add(`${report}.json`, JSON.stringify(auditJson(audit), null, 2))
  add("site-structure.txt", siteStructure(a))
  add("urls.csv", toCsv(urlRows(a)))
  add("seo.csv", toCsv(seoRows(a)))
  if (audit.speed) add("pagespeed.json", JSON.stringify(audit.speed, null, 2))
  if (audit.checklist) add("checklist.json", JSON.stringify(audit.checklist, null, 2))
  if (missing.length) add("not-saved.txt", `These files could not be saved:\n\n${missing.join("\n")}\n`)
  zip.end()
  return { blob: new Blob(parts, { type: "application/zip" }), missing: missing.length }
}
