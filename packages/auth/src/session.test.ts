import { test } from "node:test"
import assert from "node:assert/strict"
import { checkPassword, createSession, safeNextPath, verifySession } from "./session.ts"

const env = { OVERSEER_PASSWORD: "correct horse", AUTH_SECRET: "s3cret" }

test("a fresh session verifies", async () => {
  const token = await createSession(env)
  assert.equal(await verifySession(token, env), true)
})

test("changing the password signs everyone out", async () => {
  const token = await createSession(env)
  assert.equal(await verifySession(token, { ...env, OVERSEER_PASSWORD: "new one" }), false)
})

test("expired and tampered tokens fail", async () => {
  const old = await createSession(env, Date.now() - 31 * 86400_000)
  assert.equal(await verifySession(old, env), false)
  const token = await createSession(env)
  const [exp, sig] = token.split(".")
  assert.equal(await verifySession(`${Number(exp) + 999}.${sig}`, env), false)
  assert.equal(await verifySession("garbage", env), false)
  assert.equal(await verifySession(undefined, env), false)
})

test("no password set means nobody is signed in", async () => {
  const token = await createSession(env)
  assert.equal(await verifySession(token, {}), false)
})

test("password check", async () => {
  assert.equal(await checkPassword("correct horse", env), true)
  assert.equal(await checkPassword("correct hors", env), false)
  assert.equal(await checkPassword("", env), false)
})

test("next path stays on this site", () => {
  assert.equal(safeNextPath("/seekr/scans?x=1"), "/seekr/scans?x=1")
  assert.equal(safeNextPath("//evil.com"), "/")
  assert.equal(safeNextPath("/\\evil.com"), "/")
  assert.equal(safeNextPath("https://evil.com"), "/")
  assert.equal(safeNextPath(null), "/")
})
