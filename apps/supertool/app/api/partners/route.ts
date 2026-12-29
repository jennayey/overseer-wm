import { answer, readBody } from "@/lib/server/http"
import { putPartner } from "@/lib/server/inputs"

export const POST = (request: Request) => answer(async () => ({ id: await putPartner(null, await readBody(request)) }))
