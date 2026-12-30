// The messages of the Google Chat alerts. Shared by the server, which sends them, and the settings
// screen, which shows a preview. Plain rules only, no secrets.

/** What each alert says when nobody changed it, and the placeholders it can use, each with an example. */
export const ALERTS = {
  month: {
    text: "*{month} {starts}.* Retainers that don't have it yet:\n{list}\nAdd the month from the {dashboard}.",
    placeholders: {
      month: "January 2027",
      starts: "starts in 3 days",
      count: "2",
      list: "• <https://example.com|Example Client - SEO care plan>\n• <https://example.com|Sample Studio - Website care>",
      dashboard: "<https://example.com|dashboard>",
    },
  },
  finished: {
    text: "{link} reached 100%. Tasks done: {tasks}.",
    placeholders: {
      client: "Example Client",
      project: "New website",
      tasks: "24",
      link: "<https://example.com|Example Client - New website>",
    },
  },
  // The messages people make themselves. These have no default.
  message: {
    text: "",
    placeholders: { day: "Monday", date: "January 4, 2027", dashboard: "<https://example.com|dashboard>" },
  },
};

export const MAX_TEXT = 1000;
export const MAX_DAYS = 10;
export const MAX_NAME = 60;
export const MAX_MESSAGES = 30;

/** How the two alerts Overseer works out itself start. An empty text means the default one. */
export const DEFAULT_MONTH = { on: true, text: "", time: "09:00", days: 3 };
export const DEFAULT_FINISHED = { on: true, text: "", weekdays: [1, 2, 3, 4, 5], start: "09:00", end: "18:00" };
export const NEW_MESSAGE = { name: "", on: true, text: "", time: "09:00", repeat: "week", weekdays: [1, 2, 3, 4, 5], dates: [1] };

/** 0 is Sunday, as in JavaScript. Shown from Monday. */
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** Every half hour, which is how often the schedule runs. */
export const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

/** "14:30" as "2:30 PM" */
export function timeLabel(time) {
  const hour = Number(time.slice(0, 2));
  return `${hour % 12 || 12}:${time.slice(3)} ${hour < 12 ? "AM" : "PM"}`;
}

const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;
const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list.join(""));

function weekdaysLabel(weekdays) {
  if (weekdays.length === 7) return "Every day";
  if (WEEK.slice(0, 5).every((d) => weekdays.includes(d)) && weekdays.length === 5) return "Monday to Friday";
  return `Every ${and(WEEK.filter((d) => weekdays.includes(d)).map((d) => (weekdays.length > 2 ? WEEKDAYS[d].slice(0, 3) : WEEKDAYS[d])))}`;
}

/** When an alert goes out, for the list. */
export function whenLabel(kind, a) {
  if (kind === "month") return `${a.days === 1 ? "1 day" : `${a.days} days`} before a new month, ${timeLabel(a.time)}`;
  if (kind === "finished") return `When it happens. ${weekdaysLabel(a.weekdays)}, ${timeLabel(a.start)} to ${timeLabel(a.end)}`;
  return `${a.repeat === "month" ? `Every month on the ${and(a.dates.map(nth))}` : weekdaysLabel(a.weekdays)}, ${timeLabel(a.time)}`;
}

const PLACEHOLDER = /\{([^{}\n]*)\}/g;

// "@all" on its own, not the start of a longer word and not part of an email address.
const TAG_ALL = "(?<![\\w.@-])@all(?![\\w-])";
/** Whether a message tags everyone in the space. */
export const tagsAll = (text) => new RegExp(TAG_ALL, "i").test(text);

/**
 * Puts the values in, and turns @all into Chat's tag for everyone. All of it happens in one pass, so a
 * client named "{link}" or "@all" stays a name.
 */
export const fill = (text, values) =>
  text.replace(new RegExp(`${PLACEHOLDER.source}|${TAG_ALL}`, "gi"), (whole, name) => (name === undefined ? "<users/all>" : Object.hasOwn(values, name) ? values[name] : whole));

/** Why a message can't be saved, or "". */
export function textProblem(kind, text) {
  if (text.length > MAX_TEXT) return `Keep the message under ${MAX_TEXT} characters.`;
  const known = Object.keys(ALERTS[kind].placeholders);
  const wrong = [...text.matchAll(PLACEHOLDER)].find((m) => !known.includes(m[1]));
  return wrong ? `${wrong[0]} isn't a placeholder for this message. Use ${known.map((x) => `{${x}}`).join(", ")}.` : "";
}

/** A message the way Chat shows it: [{ text, bold, italic, link, tag }]. */
export function chatParts(message) {
  return message.split(/(<users\/all>|<https?:[^<>|]+\|[^<>]+>|\*[^*\n]+\*|_[^_\n]+_)/).filter(Boolean).map((x) => {
    if (x === "<users/all>") return { text: "@all", tag: true };
    const link = x.match(/^<https?:[^|]+\|(.+)>$/);
    if (link) return { text: link[1], link: true };
    if (/^\*[^*\n]+\*$/.test(x)) return { text: x.slice(1, -1), bold: true };
    if (/^_[^_\n]+_$/.test(x)) return { text: x.slice(1, -1), italic: true };
    return { text: x };
  });
}
