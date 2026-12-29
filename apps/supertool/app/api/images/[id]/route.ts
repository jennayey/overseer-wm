import { answer, checkId, HttpError } from "@/lib/server/http"
import { getImage, IMAGE_TYPES } from "@/lib/server/store"

export const GET = (_request: Request, ctx: RouteContext<"/api/images/[id]">) =>
  answer(async () => {
    const image = await getImage(checkId((await ctx.params).id))
    if (!image || !IMAGE_TYPES.includes(image.mime)) throw new HttpError(404, "Picture not found.")
    // A picture never changes: a new upload gets a new id.
    return new Response(new Uint8Array(image.data), { headers: { "content-type": image.mime, "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" } })
  })
