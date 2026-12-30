// Served under /dashboard on the Overseer domain. <Link> adds it; fetch() does not.
const BASE_PATH = "/dashboard";

/** Calls the dashboard's API, from the dashboard or from another Overseer app on the same domain. */
export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`${BASE_PATH}${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}
