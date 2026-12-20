import type { CheckFinding } from "./types.ts"

/**
 * Accessibility checks shared by Seekr and Supertool: axe-core results (from Seekr) and the
 * alt text review (from Supertool). axe rules: https://dequeuniversity.com/rules/axe/
 */

/** The axe rule set both apps run. */
export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]

/** Code to run in the page after axe-core is injected. */
export const AXE_RUN = `axe.run(document, {
  runOnly: { type: "tag", values: ${JSON.stringify(AXE_TAGS)} },
  resultTypes: ["violations"],
}).then(r => r.violations)`

export interface AxeViolation {
  id: string
  impact: "minor" | "moderate" | "serious" | "critical" | null
  help: string
  description: string
  helpUrl: string
  nodes: { target: string[]; html: string; failureSummary?: string }[]
}

export function axeFindings(violations: AxeViolation[], maxNodes = 15): CheckFinding[] {
  const out: CheckFinding[] = []
  for (const v of violations) {
    // Missing alt text is always an issue (team decision), whatever axe's impact says.
    const severity = v.id === "image-alt" || v.impact === "critical" ? "critical" : v.impact === "serious" ? "warning" : "info"
    for (const node of v.nodes.slice(0, maxNodes)) {
      out.push({
        rule: `a11y-${v.id}`,
        title: v.help,
        category: "accessibility",
        severity,
        message: (node.failureSummary || v.description)
          .replace(/Fix (any|all) of the following:\s*/g, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 400),
        selector: node.target.join(" "),
        snippet: node.html.slice(0, 240),
        fix: `See ${v.helpUrl}`,
      })
    }
  }
  return out
}

export interface ImageInfo {
  src: string
  /** null when the alt attribute is absent; "" when it is empty (decorative). */
  alt: string | null
  selector: string
}

const FILE_LIKE = /\.(jpe?g|png|gif|webp|avif|svg)$|^(img|image|dsc|screenshot)[-_ ]?\d+/i
const WORTHLESS = new Set(["image", "img", "photo", "picture", "logo", "icon", "banner", "graphic", "untitled"])

/**
 * Alt text review: axe already flags missing alt, so this flags alt text that is there
 * but does not help, such as file names, "image", or very long text.
 */
export function altTextReview(images: ImageInfo[]): CheckFinding[] {
  const out: CheckFinding[] = []
  for (const img of images) {
    const alt = img.alt?.trim()
    if (!alt) continue
    let why = ""
    if (FILE_LIKE.test(alt)) why = `looks like a file name ("${alt}")`
    else if (WORTHLESS.has(alt.toLowerCase())) why = `is just "${alt}"`
    else if (alt.length > 150) why = `is ${alt.length} characters long`
    if (!why) continue
    out.push({
      rule: "alt-text-poor",
      title: "Alt text does not describe the image",
      category: "accessibility",
      severity: "warning",
      message: `The alt text ${why}. Image: ${img.src.slice(0, 200)}`,
      selector: img.selector,
      fix: "Describe what the image shows in a short sentence, or use alt=\"\" if it is decorative.",
    })
  }
  return out
}
