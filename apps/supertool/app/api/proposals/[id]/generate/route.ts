import { DEFAULT_GEMINI_MODEL } from "@overseer/checks/vision"
import { AI_SECTIONS, type AiSection, buildPrompt, fieldsFromAnswer } from "@/lib/proposals/generate"
import { answer, apiKey, checkId, HttpError, readBody, str } from "@/lib/server/http"
import { getIndustry, getProposal, proposalContext } from "@/lib/server/store"

export const maxDuration = 90

/** Writes one section with Gemini and returns the fields to change. The builder saves them. */
export const POST = (request: Request, ctx: RouteContext<"/api/proposals/[id]/generate">) =>
  answer(async () => {
    const proposal = await getProposal(checkId((await ctx.params).id))
    const b = await readBody(request)
    const section = b.section as AiSection
    if (!AI_SECTIONS.includes(section)) throw new HttpError(400, "Unknown section.")
    const key = await apiKey("gemini_api_key")
    if (!key) throw new HttpError(400, "Add a Gemini API key in Dashboard settings first.")
    const { site, audit } = await proposalContext(proposal)
    const industry = await getIndustry(audit?.industryId ?? null)
    const prompt = buildPrompt(section, {
      clientName: str(b.clientName),
      location: str(b.location),
      industry: str(b.industry),
      profileUrl: str(b.profileUrl, 500),
      services: Array.isArray(b.services) ? b.services.map((s) => str(s, 80)).slice(0, 10) : [],
      industryContext: industry ? `${industry.name}\n${industry.context}` : "",
      site,
    })
    const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.7, maxOutputTokens: 8192, responseMimeType: "application/json" } }),
      signal: AbortSignal.timeout(80_000),
    })
    if (res.status === 429) throw new HttpError(429, "Gemini's rate limit was reached. Wait a minute, then retry.")
    if (!res.ok) throw new HttpError(502, `Gemini returned an error (${res.status}).`)
    const candidate = ((await res.json()) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[] }).candidates?.[0]
    const text = (candidate?.content?.parts ?? []).map((p) => p.text ?? "").join("")
    let parsed: unknown
    try {
      parsed = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```\s*$/g, ""))
    } catch {
      throw new HttpError(502, candidate?.finishReason === "MAX_TOKENS" ? "The AI's answer was cut off." : "The AI's answer could not be read.")
    }
    if (!parsed || typeof parsed !== "object") throw new HttpError(502, "The AI's answer could not be read.")
    return { fields: fieldsFromAnswer(section, parsed as Record<string, unknown>) }
  })
