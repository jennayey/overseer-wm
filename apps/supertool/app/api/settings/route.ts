import { answer } from "@/lib/server/http"
import { getSettings } from "@/lib/server/store"

/** Everything on the settings screens, for Supertool's own page and the home app's. */
export const GET = () => answer(getSettings)
