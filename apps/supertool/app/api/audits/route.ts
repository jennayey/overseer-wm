import { answer, idList, optionalId, readBody, str } from "@/lib/server/http"
import { createAudits, deleteAudits } from "@/lib/server/store"

export const POST = (request: Request) =>
  answer(async () => {
    const b = await readBody(request)
    const urls = Array.isArray(b.urls) ? b.urls.filter((u): u is string => typeof u === "string") : []
    return { ids: await createAudits({ urls, listId: optionalId(b.listId), listName: str(b.listName, 120), partnerId: optionalId(b.partnerId), industryId: optionalId(b.industryId) }) }
  })

export const DELETE = (request: Request) => answer(async () => ({ deleted: await deleteAudits(idList((await readBody(request)).ids)) }))
