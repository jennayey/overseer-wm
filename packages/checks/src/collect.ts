import { AXE_RUN, altTextReview, axeFindings, type AxeViolation, type ImageInfo } from "./a11y.ts"
import { ogFindings, ogRows, type OgImageSize, type OgRow } from "./og.ts"
import { seoPageChecks } from "./seo.ts"
import { detectPlatform, detectTrackers, type Platform, type Trackers } from "./tracking.ts"
import type { CheckFinding, PageMeta } from "./types.ts"

/**
 * Runs every shared page check on a page that is already open in the browser, so Seekr and
 * Supertool collect the same facts and report the same findings.
 */

/** The parts of a Playwright page these checks need. */
export interface CheckablePage {
  evaluate<R>(script: string): Promise<R>
  addScriptTag(opts: { content: string }): Promise<unknown>
}

export interface PageFacts {
  title: string
  lang: string
  meta: Record<string, string>
  canonical: string | null
  h1: { text: string; selector: string }[]
  jsonLdTypes: string[]
  images: ImageInfo[]
}

/** Runs inside the page. Kept as a plain string so the bundler can't add helpers the page lacks. */
export const FACTS_SCRIPT = String.raw`
(() => {
  function cssPath(el) {
    if (el.id && document.querySelectorAll("#" + CSS.escape(el.id)).length === 1) return "#" + CSS.escape(el.id);
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && parts.length < 5) {
      if (node.id && document.querySelectorAll("#" + CSS.escape(node.id)).length === 1) { parts.unshift("#" + CSS.escape(node.id)); break; }
      let part = node.tagName.toLowerCase();
      const parent = node.parentElement;
      if (parent) {
        const same = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
        if (same.length > 1) part += ":nth-of-type(" + (same.indexOf(node) + 1) + ")";
      }
      parts.unshift(part);
      node = parent;
      if (node === document.body) { parts.unshift("body"); break; }
    }
    return parts.join(" > ");
  }
  const meta = {};
  document.querySelectorAll("meta[name], meta[property]").forEach((m) => {
    const key = (m.getAttribute("property") || m.getAttribute("name") || "").toLowerCase().trim();
    if (key && !(key in meta)) meta[key] = m.getAttribute("content") || "";
  });
  const types = new Set();
  const addTypes = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(addTypes);
    const t = node["@type"];
    (Array.isArray(t) ? t : [t]).forEach((x) => { if (typeof x === "string") types.add(x); });
    if (node["@graph"]) addTypes(node["@graph"]);
  };
  document.querySelectorAll('script[type="application/ld+json"]').forEach((sc) => {
    try { addTypes(JSON.parse(sc.textContent || "")); } catch (e) {}
  });
  const canonical = document.querySelector('link[rel="canonical"]');
  return {
    title: document.title || "",
    lang: document.documentElement.getAttribute("lang") || "",
    meta,
    canonical: canonical ? canonical.getAttribute("href") : null,
    h1: Array.from(document.querySelectorAll("h1")).map((h) => ({ text: (h.innerText || h.textContent || "").trim().slice(0, 120), selector: cssPath(h) })),
    jsonLdTypes: Array.from(types).slice(0, 50),
    images: Array.from(document.querySelectorAll("img")).slice(0, 300).map((img) => ({ src: img.currentSrc || img.src || "", alt: img.getAttribute("alt"), selector: cssPath(img) })),
  };
})()
`

export interface PageCheckResult {
  facts: PageFacts
  findings: CheckFinding[]
  og: OgRow[]
  trackers: Trackers
  platform: Platform
}

export async function runPageChecks(
  page: CheckablePage,
  input: {
    finalUrl: string
    html: string
    /** URLs the page asked for while loading. */
    requested: string[]
    headers: Record<string, string>
    /** axe-core's source, or null to skip the accessibility check. */
    axeSource: string | null
    altText?: boolean
    /** Facts already read with FACTS_SCRIPT, for callers that change the page before these checks run. */
    facts?: PageFacts
  },
): Promise<PageCheckResult> {
  const facts = input.facts ?? (await page.evaluate<PageFacts>(FACTS_SCRIPT))
  const pageMeta: PageMeta = { url: input.finalUrl, title: facts.title, lang: facts.lang, meta: facts.meta, canonical: facts.canonical, h1: facts.h1, jsonLdTypes: facts.jsonLdTypes }
  const findings = seoPageChecks(pageMeta)

  const ogImage = facts.meta["og:image"]
  const og = ogRows(facts.meta, input.finalUrl, ogImage ? await measureImage(page, ogImage, input.finalUrl) : null)
  findings.push(...ogFindings(og))

  const text = `${input.html}\n${input.requested.join("\n")}`
  if (input.axeSource) {
    try {
      await page.addScriptTag({ content: input.axeSource })
      findings.push(...axeFindings(await page.evaluate<AxeViolation[]>(AXE_RUN)))
    } catch (err) {
      console.error("axe failed", err)
    }
  }
  if (input.altText !== false) findings.push(...altTextReview(facts.images))
  return { facts, findings, og, trackers: detectTrackers(text), platform: detectPlatform(text, input.headers) }
}

/** Loads an image in the page to read its real size (for the og:image check). */
async function measureImage(page: CheckablePage, src: string, base: string): Promise<OgImageSize | null> {
  let abs: string
  try {
    abs = new URL(src, base).href
  } catch {
    return null
  }
  return page
    .evaluate<OgImageSize | null>(`new Promise((resolve) => {
      const img = new Image();
      const t = setTimeout(() => resolve(null), 6000);
      img.onload = () => { clearTimeout(t); resolve({ width: img.naturalWidth, height: img.naturalHeight }); };
      img.onerror = () => { clearTimeout(t); resolve(null); };
      img.src = ${JSON.stringify(abs)};
    })`)
    .catch(() => null)
}
