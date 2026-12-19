// Trello client (moved from Rover-Dashboard). Used by the dashboard, which is the
// only app that talks to Trello; Seekr tasks reach Trello through the dashboard.
//
// env needs TRELLO_KEY, TRELLO_TOKEN, TRELLO_BOARD_ID (and optionally TRELLO_LIST_NAME).

export const DEFAULT_TRELLO_LIST = "Backlog";

/** An error with an HTTP status the API can answer with. trelloStatus is Trello's own status. */
export class TrelloError extends Error {
  constructor(status, message, trelloStatus) {
    super(message);
    this.status = status;
    this.trelloStatus = trelloStatus;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One Trello REST call, retrying when Trello rate limits. */
export async function trello(env, method, path, params = {}) {
  const url = new URL(`https://api.trello.com/1${path}`);
  url.searchParams.set("key", env.TRELLO_KEY);
  url.searchParams.set("token", env.TRELLO_TOKEN);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url.toString(), { method, headers: { accept: "application/json" } });
    if (res.status === 429) {
      await sleep(1000 * (attempt + 1));
      continue;
    }
    const text = await res.text();
    if (!res.ok) {
      throw new TrelloError(502, `Trello ${method} ${path} failed (${res.status}): ${text.slice(0, 200)}`, res.status);
    }
    return text ? JSON.parse(text) : null;
  }
  throw new TrelloError(503, "Trello rate limit reached. Wait a few seconds and try again.");
}

/** Board, open lists and open cards (by id), used to show where each sent task is now. */
export async function trelloSnapshot(env) {
  const [board, lists, cards] = await Promise.all([
    trello(env, "GET", `/boards/${env.TRELLO_BOARD_ID}`, { fields: "name,url" }),
    trello(env, "GET", `/boards/${env.TRELLO_BOARD_ID}/lists`, { filter: "open", fields: "name" }),
    trello(env, "GET", `/boards/${env.TRELLO_BOARD_ID}/cards`, { filter: "open", fields: "dueComplete,idList,shortUrl" }),
  ]);
  return { board, lists, cards: new Map(cards.map((c) => [c.id, c])) };
}

export function trelloListName(env) {
  return String(env.TRELLO_LIST_NAME || "").trim().slice(0, 100) || DEFAULT_TRELLO_LIST;
}

/** The open list new cards go into (TRELLO_LIST_NAME, default "Backlog"). */
export async function findBacklogList(env) {
  const want = trelloListName(env);
  const lists = await trello(env, "GET", `/boards/${env.TRELLO_BOARD_ID}/lists`, { filter: "open", fields: "name" });
  const found = lists.find((l) => l.name.trim().toLowerCase() === want.toLowerCase());
  if (!found) throw new TrelloError(400, `There is no open list called "${want}" on the Trello board. Add one, or set TRELLO_LIST_NAME.`);
  return found;
}
