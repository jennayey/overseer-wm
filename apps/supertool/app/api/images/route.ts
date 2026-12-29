import { answer, HttpError } from "@/lib/server/http"
import { IMAGE_TYPES, type ImageKind, saveImage } from "@/lib/server/store"

const MAX = 4_000_000

/** Saves a picture. The browser makes it smaller first, because Vercel accepts at most 4.5 MB. */
export const POST = (request: Request) =>
  answer(async () => {
    const kind = new URL(request.url).searchParams.get("kind") as ImageKind
    const mime = request.headers.get("content-type") ?? ""
    if (!["logo", "case", "mockup"].includes(kind) || !IMAGE_TYPES.includes(mime)) throw new HttpError(400, "Use a PNG, JPG, WebP or GIF picture.")
    const data = Buffer.from(await request.arrayBuffer())
    if (!data.length || data.length > MAX) throw new HttpError(413, "This picture is too large. Use one under 4 MB.")
    return { id: await saveImage(kind, mime, data) }
  })
