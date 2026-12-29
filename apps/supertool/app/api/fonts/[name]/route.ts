import { readFont } from "@/lib/server/fonts"
import { answer, HttpError } from "@/lib/server/http"

export const GET = (_request: Request, ctx: RouteContext<"/api/fonts/[name]">) =>
  answer(async () => {
    const font = await readFont((await ctx.params).name)
    if (!font) throw new HttpError(404, "Font not found.")
    return new Response(new Uint8Array(font.data), { headers: { "content-type": font.mime, "cache-control": "private, max-age=86400" } })
  })
