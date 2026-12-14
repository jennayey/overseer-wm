import { dbErrorResponse } from "@/lib/server/db"
import { getTeamSettings, updateTeamSettings, type TeamUpdate } from "@/lib/server/team"

export async function GET() {
  try {
    return Response.json({ configured: true, ...(await getTeamSettings()) })
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function POST(request: Request) {
  let body: TeamUpdate
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }
  try {
    return Response.json({ configured: true, ...(await updateTeamSettings(body)) })
  } catch (err) {
    return dbErrorResponse(err)
  }
}
