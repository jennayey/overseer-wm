import { test } from "node:test"
import assert from "node:assert/strict"
import { parseTeammate } from "./teammate.ts"

test("trims fields and leaves role optional", () => {
  assert.deepEqual(parseTeammate({ name: " Ana ", email: " ana@example.com " }), {
    value: { name: "Ana", email: "ana@example.com", role: "" },
  })
})

test("rejects a missing name, a bad email, long text and junk", () => {
  assert.ok("error" in parseTeammate({ name: " ", email: "a@example.com" }))
  assert.ok("error" in parseTeammate({ name: "Ana", email: "ana" }))
  assert.ok("error" in parseTeammate({ name: "a".repeat(201), email: "a@example.com" }))
  assert.ok("error" in parseTeammate(null))
  assert.ok("error" in parseTeammate({ name: 5, email: {} }))
})
