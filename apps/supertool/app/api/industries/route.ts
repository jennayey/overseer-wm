import { answer, readBody } from "@/lib/server/http"
import { putIndustry } from "@/lib/server/inputs"

export const POST = (request: Request) => answer(async () => ({ id: await putIndustry(null, await readBody(request)) }))
