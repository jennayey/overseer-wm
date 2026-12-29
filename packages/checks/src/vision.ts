import type { CheckFinding } from "./types.ts"

/**
 * Gemini visual checks (moved from Supertool), shared by Seekr and Supertool.
 * The caller passes the screenshot and the criteria; the Gemini key comes from global settings.
 * API docs: https://ai.google.dev/gemini-api/docs/image-understanding
 */

export interface VisionCriterion {
  id: string
  label: string
  /** What Gemini should look for. */
  instruction: string
}

export interface VisionResult {
  id: string
  label: string
  pass: boolean | null
  detail: string
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.6-flash"

/** Visual QA criteria for a finished site (Seekr). Supertool passes its own audit criteria. */
export const QA_CRITERIA: VisionCriterion[] = [
  { id: "layout", label: "Layout", instruction: "Are any elements overlapping, cut off, misaligned or spilling out of their containers?" },
  { id: "text", label: "Text", instruction: "Is any text unreadable, too small, clipped, or low contrast against its background?" },
  { id: "placeholder", label: "Placeholder content", instruction: "Is there placeholder content left in, such as lorem ipsum, 'Heading', 'This is some text', or stock template copy?" },
  { id: "images", label: "Images", instruction: "Are any images broken, stretched, pixelated or badly cropped?" },
]

export async function analyzeScreenshot(opts: {
  imageBase64: string
  mimeType: "image/jpeg" | "image/png"
  pageUrl: string
  criteria: VisionCriterion[]
  apiKey: string
  viewport?: string
  /** What "pass": true stands for. The default suits criteria that look for problems. */
  passMeans?: string
  /** Background about the business, such as Supertool's industry notes. */
  context?: string
  model?: string
  signal?: AbortSignal
}): Promise<VisionResult[]> {
  const list = opts.criteria.map((c, i) => `${i + 1}. ${c.label} (id "${c.id}"): ${c.instruction}`).join("\n")
  const prompt = `You are reviewing a ${opts.viewport ?? "desktop"} screenshot of the website ${opts.pageUrl}.
${opts.context ? `${opts.context}\n` : ""}For EACH criterion, answer with "pass" (${opts.passMeans ?? "true when there is no problem, false when there is one, null when unclear"}) and a one or two sentence "detail".

${list}

Respond with raw JSON only, shaped like {"<id>": {"pass": true, "detail": "..."}}.`
  const model = opts.model || DEFAULT_GEMINI_MODEL
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": opts.apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: opts.mimeType, data: opts.imageBase64 } }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 4096, responseMimeType: "application/json" },
    }),
    signal: opts.signal,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => "")
    throw new Error(`Gemini returned ${res.status}${res.status === 429 ? " (rate limit)" : ""}: ${text.slice(0, 200)}`)
  }
  const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? ""
  return parseVisionAnswer(text, opts.criteria)
}

/** Reads Gemini's JSON answer, tolerating code fences or extra text around it. */
export function parseVisionAnswer(text: string, criteria: VisionCriterion[]): VisionResult[] {
  let data: Record<string, { pass?: unknown; detail?: unknown }> = {}
  const tryParse = (s: string) => {
    try {
      return JSON.parse(s)
    } catch {
      return null
    }
  }
  data = tryParse(text) ?? tryParse(text.replace(/```(?:json)?/gi, "").match(/\{[\s\S]*\}/)?.[0] ?? "") ?? {}
  return criteria.map((c) => {
    const r = data[c.id] ?? {}
    return {
      id: c.id,
      label: c.label,
      pass: typeof r.pass === "boolean" ? r.pass : null,
      detail: typeof r.detail === "string" ? r.detail.slice(0, 400) : "",
    }
  })
}

/** Failed criteria become warnings (team decision: Gemini notes are warnings). */
export function visionFindings(results: VisionResult[], pageUrl: string): CheckFinding[] {
  return results
    .filter((r) => r.pass === false)
    .map((r) => ({
      rule: `vision-${r.id}`,
      title: `Visual check: ${r.label}`,
      category: "style" as const,
      severity: "warning" as const,
      message: `${r.detail || "Gemini flagged a problem."} (${pageUrl})`,
      fix: "Open the page and check this area by eye; Gemini can be wrong.",
    }))
}
