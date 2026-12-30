import { connection } from "next/server"
import { setupResponse } from "@overseer/settings/setup"

/** Which keys this app is missing, for the banner in every app. Behind the login; never a value. */
export async function GET() {
  // Ask at request time. Without this the answer could be fixed when the app is built.
  await connection()
  return setupResponse("supertool")
}
