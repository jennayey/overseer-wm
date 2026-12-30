import "server-only"
import { cleanChecklist } from "@overseer/supertool-kit/checklist.ts"
import { optionalId, str } from "./http.ts"
import { saveCase, saveIndustry, savePartner } from "./store.ts"

type Body = Record<string, unknown>

export const putPartner = (id: string | null, b: Body) => savePartner(id, { name: str(b.name, 120), logoImageId: optionalId(b.logoImageId), theme: b.theme })
export const putIndustry = (id: string | null, b: Body) => saveIndustry(id, { name: str(b.name, 120), context: str(b.context, 4000), items: cleanChecklist(b.items) })
export const putCase = (id: string | null, b: Body) => saveCase(id, b)
