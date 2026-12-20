// Open without a login, so the deploy can be checked on its own.
export function GET() {
  return Response.json({ ok: true })
}
