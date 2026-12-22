import { dbErrorResponse } from "@overseer/db"
import { addTeammate } from "@overseer/settings/team"
import { parseTeammate } from "@overseer/settings/teammate"

// Behind the login (see proxy.ts).
export async function POST(request: Request) {
  const parsed = parseTeammate(await request.json().catch(() => null))
  if ("error" in parsed) return Response.json(parsed, { status: 400 })
  try {
    return Response.json({ teammate: await addTeammate(parsed.value) })
  } catch (err) {
    return dbErrorResponse(err)
  }
}
