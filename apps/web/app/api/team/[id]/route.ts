import { dbErrorResponse } from "@overseer/db"
import { deleteTeammate, updateTeammate } from "@overseer/settings/team"
import { parseTeammate } from "@overseer/settings/teammate"

const gone = () => Response.json({ error: "That teammate is no longer on the list." }, { status: 404 })

/** Ids are Postgres integers; anything else cannot exist. */
async function teammateId(params: Promise<{ id: string }>) {
  const { id } = await params
  return /^[1-9]\d{0,8}$/.test(id) ? Number(id) : null
}

// Behind the login (see proxy.ts).
export async function PATCH(request: Request, { params }: RouteContext<"/api/team/[id]">) {
  const id = await teammateId(params)
  if (id === null) return gone()
  const parsed = parseTeammate(await request.json().catch(() => null))
  if ("error" in parsed) return Response.json(parsed, { status: 400 })
  try {
    const teammate = await updateTeammate(id, parsed.value)
    return teammate ? Response.json({ teammate }) : gone()
  } catch (err) {
    return dbErrorResponse(err)
  }
}

export async function DELETE(_request: Request, { params }: RouteContext<"/api/team/[id]">) {
  const id = await teammateId(params)
  if (id === null) return gone()
  try {
    await deleteTeammate(id)
    return Response.json({ ok: true })
  } catch (err) {
    return dbErrorResponse(err)
  }
}
