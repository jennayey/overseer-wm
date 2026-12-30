import { cleanChecklist } from "@overseer/supertool-kit/checklist.ts"
import { answer, HttpError, readBody } from "@/lib/server/http"
import { writeConfig } from "@/lib/server/store"

/** The shared checklist, used for every audit. */
export const PUT = (request: Request) =>
  answer(async () => {
    const items = cleanChecklist((await readBody(request)).items)
    if (!items.length) throw new HttpError(400, "Keep at least one check.")
    await writeConfig("checklist", items)
  })
