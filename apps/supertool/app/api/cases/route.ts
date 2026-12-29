import { answer, readBody } from "@/lib/server/http"
import { putCase } from "@/lib/server/inputs"

export const POST = (request: Request) => answer(async () => ({ id: await putCase(null, await readBody(request)) }))
