/** Calls one of our own API routes and throws an Error with a message fit for a toast. */
export async function send<T>(method: "GET" | "POST" | "PATCH" | "DELETE", url: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error("Could not reach Overseer. Check your connection.")
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Try again.")
  return data as T
}

export const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err))
