import { getBrowser } from "@overseer/browser"

export * from "./pdf-html.ts"

/** Prints self contained HTML (from pdfDocument) to an A4 PDF with the shared headless Chromium. */
export async function renderPdf(html: string): Promise<Uint8Array> {
  const browser = await getBrowser()
  const context = await browser.newContext()
  try {
    const page = await context.newPage()
    // No network: the HTML is self contained, so nothing outside can be loaded while printing.
    await page.route("**/*", (route) => route.abort())
    await page.setContent(html, { waitUntil: "load" })
    return await page.pdf({ format: "A4", printBackground: true, margin: { top: "16mm", bottom: "16mm", left: "14mm", right: "14mm" } })
  } finally {
    await context.close()
  }
}
