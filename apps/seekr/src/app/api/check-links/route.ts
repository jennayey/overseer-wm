import { checkLinks } from "@/lib/server/check-links"

export const maxDuration = 60

export async function POST(request: Request) {
  let body: { urls?: unknown }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }
  if (!Array.isArray(body.urls)) {
    return Response.json({ error: "urls must be an array" }, { status: 400 })
  }
  const urls = body.urls
    .filter((u): u is string => typeof u === "string" && /^https?:\/\//i.test(u))
    .slice(0, 40)
  return Response.json({ results: await checkLinks(urls) })
}
