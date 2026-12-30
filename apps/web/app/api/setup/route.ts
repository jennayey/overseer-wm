import { connection } from "next/server"
import { setupResponse } from "@overseer/settings/setup"
import { ZONES } from "../../../zones.ts"
import { builtZones } from "../../../zones-built.ts"

/** Which keys and links the home app is missing, for the banner in every app. Behind the login; never a value. */
export async function GET() {
  await connection()
  const { origins } = builtZones()
  return setupResponse("home", ZONES.filter((z) => !origins[z]).map((z) => `${z}_url`))
}
