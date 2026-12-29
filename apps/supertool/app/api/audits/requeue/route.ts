import { answer, idList, readBody } from "@/lib/server/http"
import { requeueAudits } from "@/lib/server/store"

export const POST = (request: Request) => answer(async () => ({ queued: await requeueAudits(idList((await readBody(request)).ids)) }))
