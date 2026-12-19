/**
 * Shared password sign in for every Overseer app.
 *
 * There is one team password (OVERSEER_PASSWORD). Signing in sets a cookie that holds an
 * expiry time and an HMAC signature. Every app checks the signature with the same secret, so
 * one sign in works on /seekr, /dashboard and /supertool. Changing the password signs
 * everyone out, because the password is part of the signing key.
 *
 * Uses Web Crypto only, so it runs in proxy, route handlers and server components.
 */

export const SESSION_COOKIE = "overseer_session"
export const SESSION_DAYS = 30
export const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60

const encoder = new TextEncoder()

type Env = Record<string, string | undefined>

export class AuthNotConfigured extends Error {
  constructor() {
    super("OVERSEER_PASSWORD is not set. Add it in each Vercel project's environment variables.")
  }
}

export function authConfigured(env: Env = process.env) {
  return !!env.OVERSEER_PASSWORD
}

async function signingKey(env: Env): Promise<CryptoKey> {
  const password = env.OVERSEER_PASSWORD
  if (!password) throw new AuthNotConfigured()
  const material = `${env.AUTH_SECRET ?? ""}\u0000${password}`
  return crypto.subtle.importKey("raw", encoder.encode(material), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ])
}

function toBase64Url(bytes: ArrayBuffer): string {
  let s = ""
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    const s = atob(text.replace(/-/g, "+").replace(/_/g, "/"))
    const out = new Uint8Array(s.length)
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

const payloadFor = (expires: number) => `overseer:v1:${expires}`

/** Makes a new session token that lasts SESSION_DAYS. */
export async function createSession(env: Env = process.env, now = Date.now()): Promise<string> {
  const expires = Math.floor(now / 1000) + SESSION_MAX_AGE
  const sig = await crypto.subtle.sign("HMAC", await signingKey(env), encoder.encode(payloadFor(expires)))
  return `${expires}.${toBase64Url(sig)}`
}

/** True when the token was signed with the current password and has not expired. */
export async function verifySession(token: string | undefined | null, env: Env = process.env, now = Date.now()) {
  if (!token || !authConfigured(env)) return false
  const [expText, sigText] = token.split(".")
  const expires = Number(expText)
  if (!Number.isInteger(expires) || expires * 1000 < now) return false
  const sig = sigText ? fromBase64Url(sigText) : null
  if (!sig) return false
  return crypto.subtle.verify("HMAC", await signingKey(env), sig, encoder.encode(payloadFor(expires)))
}

/**
 * Compares a typed password with OVERSEER_PASSWORD in constant time, by comparing
 * HMACs of both under a random key.
 */
export async function checkPassword(typed: string, env: Env = process.env): Promise<boolean> {
  const expected = env.OVERSEER_PASSWORD
  if (!expected) throw new AuthNotConfigured()
  const key = await crypto.subtle.importKey(
    "raw",
    crypto.getRandomValues(new Uint8Array(32)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  )
  const [a, b] = await Promise.all([
    crypto.subtle.sign("HMAC", key, encoder.encode(typed)),
    crypto.subtle.sign("HMAC", key, encoder.encode(expected)),
  ])
  const x = new Uint8Array(a)
  const y = new Uint8Array(b)
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

/** Only allows same-site paths after login, so ?next= cannot send people to another site. */
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback
  return next
}
