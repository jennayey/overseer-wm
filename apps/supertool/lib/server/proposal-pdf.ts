import "server-only"
import { getBrowser } from "@overseer/browser"
import { imgUrl } from "@overseer/supertool-kit/base-path.ts"
import { fontFaces, REPORT_FONTS } from "@overseer/supertool-kit/fonts.ts"
import { PAGINATE_SOURCE } from "@overseer/supertool-kit/proposals/paginate.ts"
import { renderProposal } from "@overseer/supertool-kit/proposals/render.ts"
import { REPORT_CSS } from "@overseer/supertool-kit/proposals/report-css.ts"
import { readFont } from "./fonts.ts"
import { getImage, type Proposal, proposalContext } from "./store.ts"

const dataUri = (f: { mime: string; data: Buffer }) => `data:${f.mime};base64,${f.data.toString("base64")}`

/** Prints a proposal. Pictures and fonts are put inside the page, and it has no network access. */
export async function proposalPdf(proposal: Proposal): Promise<Uint8Array> {
  const { site, partner } = await proposalContext(proposal)
  let html = renderProposal(proposal.type, proposal.data, { site, partner }).pages.join("\n")

  const prefix = imgUrl("")
  const ids = new Set([...html.matchAll(/\/supertool\/api\/images\/([\w-]+)/g)].map((m) => m[1]))
  for (const id of ids) {
    const image = await getImage(id)
    html = html.replaceAll(`"${prefix}${id}"`, `"${image ? dataUri(image) : ""}"`)
  }
  const fonts = new Map<string, string>()
  await Promise.all(
    REPORT_FONTS.map(async (f) => {
      const file = await readFont(f.name).catch(() => null)
      if (file) fonts.set(f.name, dataUri(file))
    }),
  )

  const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
${fontFaces((name) => fonts.get(name) ?? null)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{font-family:'Inter',sans-serif;background:#fff}
@page{size:816px 1155px;margin:0}
${REPORT_CSS}
.rpt-preview-wrapper{gap:0;padding:0;background:#fff;display:block}
.rpt-page{width:816px;min-height:1155px;height:1155px;box-shadow:none;border-radius:0;break-after:page;break-inside:avoid;overflow:hidden}
.rpt-page:last-child{break-after:auto}
.rpt-narrative,[contenteditable]{border-color:transparent!important;outline:none!important}
.rpt-editable:empty::before{content:none!important}
.rpt-img-replace,.rpt-img-empty-hint,.rpt-mockup-placeholder,.rpt-empty{display:none!important}
</style></head><body><div class="rpt-preview-wrapper">${html}</div></body></html>`

  const context = await (await getBrowser()).newContext({ viewport: { width: 816, height: 1155 } })
  try {
    const page = await context.newPage()
    await page.route("**/*", (route) => route.abort())
    await page.setContent(doc, { waitUntil: "load" })
    await page.evaluate(`(async () => { await document.fonts.ready; (${PAGINATE_SOURCE})(document.querySelector(".rpt-preview-wrapper")) })()`)
    return await page.pdf({ width: "816px", height: "1155px", printBackground: true, preferCSSPageSize: true })
  } finally {
    await context.close()
  }
}

/** Sends a file in pieces: Vercel limits a normal answer to 4.5 MB, but not a streamed one. */
export function streamFile(data: Uint8Array | string, type: string, name: string): Response {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data
  let at = 0
  const body = new ReadableStream<Uint8Array>({
    pull(ctrl) {
      if (at >= bytes.length) return ctrl.close()
      ctrl.enqueue(bytes.subarray(at, (at += 256_000)))
    },
  })
  const plain = name.replace(/[^\w.-]+/g, "-")
  return new Response(body, {
    headers: {
      "content-type": type,
      "content-disposition": `attachment; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "x-content-type-options": "nosniff",
      "cache-control": "no-store",
    },
  })
}
