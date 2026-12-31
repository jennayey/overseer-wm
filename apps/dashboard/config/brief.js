// The client brief, as data. The form asks for FORM's fields, and the tabs below are what goes
// into the Google Doc. A change to the brief is made here only; the Apps Script stays the same.
// Source: the "Client brief outline" doc (https://claude.ai/artifact/35nTV7AhEnk8bzmEmwR5nb).
//
// Each client has one Google Doc: CLIENT_TABS once, then projectTab() for every project.

export const BRIEF_SERVICES = ["Website", "Design", "SEO", "GHL"];

/** Who fills which role: the owner of that task list. "" is the General list, the project lead. */
export const TEAM_ROLES = [
  ["leadName", "Project lead", ""],
  ["webName", "Website developer", "Website"],
  ["designName", "Designer", "Design"],
  ["seoName", "SEO specialist", "SEO"],
  ["ghlName", "GHL specialist", "GHL"],
];

/**
 * The short form. A field is [key, label, options]:
 *   type    text (default), team (a pick list of the team), long, lines (one item per line), date, url, select or chips
 *   service only asked when that service is picked
 *   retainer only asked for retainers
 */
export const FORM = [
  {
    id: "client", title: "Client details", newClientOnly: true,
    fields: [
      ["industry", "Industry"],
      ["locations", "Locations served"],
      ["contact", "Main contact name and role"],
      ["email", "Email"],
      ["phone", "Phone"],
      ["whatsapp", "WhatsApp"],
      ["channel", "Preferred channel", { type: "select", options: ["Email", "WhatsApp"] }],
      ["timezone", "Time zone", { hint: "e.g. EST (UTC-5)" }],
      ["hours", "Working hours", { hint: "e.g. 9 AM to 5 PM, client's time" }],
      ["approver", "Who approves work"],
    ],
  },
  {
    id: "project", title: "Project",
    fields: [
      ["projectName", "Project name"],
      ["projectType", "Project type", { type: "select", options: ["One-time", "Monthly retainer", "Mixed"] }],
      ["startDate", "Start date", { type: "date" }],
      ["dueDate", "Target launch or due date", { type: "date" }],
      ["retainerCycle", "Retainer cycle", { hint: "e.g. starts on the 1st", retainer: true }],
      ["platform", "Platform we are building on", { type: "select", options: ["Webflow", "Squarespace", "WordPress", "Other"], service: "Website" }],
      ["services", "Services in scope", { type: "chips", options: BRIEF_SERVICES, wide: true }],
      ["summary", "Project summary", { type: "long", hint: "2 to 3 sentences: what we are doing and why", wide: true }],
    ],
  },
  {
    id: "goals", title: "Goals",
    fields: [
      ["goal", "Primary goal (one per line)", { type: "lines", wide: true }],
      ["goals2", "Secondary goals (one per line)", { type: "lines", wide: true }],
      ["success", "How we measure success (one per line)", { type: "lines", wide: true }],
      ["avoid", "What the client does not want (one per line)", { type: "lines", wide: true }],
    ],
  },
  {
    id: "scope", title: "Team and scope",
    fields: [
      ...TEAM_ROLES.map(([key, label]) => [key, label, { type: "team" }]),
      ["inScope", "In scope (one per line)", { type: "lines", wide: true }],
      ["outScope", "Out of scope (one per line)", { type: "lines", wide: true }],
    ],
  },
  {
    id: "links", title: "Links", folded: true,
    fields: [
      ["driveFolder", "Drive folder", { type: "url", newClientOnly: true }],
      ["website", "Live website", { type: "url", newClientOnly: true }],
      ["staging", "Staging site", { type: "url", newClientOnly: true }],
      ["dashboardLink", "Project in Clients and Projects", { type: "url" }],
      ["figma", "Figma file", { type: "url" }],
      ["sitemap", "Sitemap", { type: "url" }],
      ["copyDoc", "Website copy document", { type: "url" }],
      ["ghlLink", "GHL sub-account", { type: "url" }],
      ["seoFile", "SEO file", { type: "url" }],
      ["auditLink", "Audit from Audits and Proposals", { type: "url" }],
      ["seekrLink", "Website QA report", { type: "url" }],
      ["proposal", "Proposal file (if applicable)", { type: "url" }],
    ],
  },
];

/** Every form field by key. */
export const FIELDS = Object.fromEntries(FORM.flatMap((g) => g.fields.map(([key, label, o = {}]) => [key, { type: "text", ...o, label, newClientOnly: Boolean(g.newClientOnly || o.newClientOnly) }])));

/** Project links on the dashboard fill in these fields when their label matches. */
export const LINK_LABELS = [
  ["staging", /staging/i],
  ["figma", /figma/i],
  ["sitemap", /sitemap/i],
  ["copyDoc", /copy/i],
  ["ghlLink", /\bghl\b|gohighlevel|go high level/i],
  ["seekrLink", /seekr/i],
  ["auditLink", /supertool|audit/i],
  ["seoFile", /\bseo\b/i],
  ["proposal", /proposal/i],
];

// ---------- what goes in the Google Doc ----------
//
// Blocks: { heading }, { label }, { text }, { list }, { table } (first row is the header).
// A row is [label, answer key, text shown while there is no answer].

const fields = (rows, a, head = ["Field", "Details"]) => ({ table: [head, ...rows.map(([label, key, empty = ""]) => [label, a[key] || empty])] });
const links = (rows, a) => fields(rows, a, ["Link", "Address"]);
const grid = (head, rows, fill = {}) => ({ table: [head, ...rows.map((label) => head.map((_, i) => (i ? fill[i] || "" : label)))] });
const bullets = (rows, a) => ({ list: rows.map(([label, key]) => ({ label: `${label}:`, text: a[key] || "" })) });
// Dashes or bullets typed at the start of a line are dropped, as the doc adds its own.
const items = (text) => {
  const found = String(text || "").split("\n").map((t) => t.trim().replace(/^[-*•]\s+/, "")).filter(Boolean);
  return { list: found.length ? found : [""] };
};

export function clientTabs(a) {
  return [
    {
      title: "Client",
      blocks: [
        { heading: "Client" },
        fields([
          ["Business name", "client"],
          ["Industry", "industry"],
          ["Locations served", "locations"],
          ["Main contact name and role", "contact"],
          ["Email", "email"],
          ["Phone", "phone"],
          ["WhatsApp", "whatsapp"],
          ["Preferred channel", "channel", "Email / WhatsApp"],
          ["Time zone", "timezone"],
          ["Working hours", "hours"],
          ["Who approves work", "approver"],
          ["Other contacts", "", "Name, role, email"],
          ["About the business", "", "2 to 3 sentences"],
          ["Target audience", ""],
          ["Brand voice and tone", ""],
        ], a),
        { label: "Main competitors" },
        grid(["Competitor", "Website link", "Notes"], ["", "", ""]),
      ],
    },
    {
      title: "Logins and access",
      blocks: [
        { heading: "Logins and access" },
        { text: "Record where each login is stored, never the password." },
        grid(["System", "Login URL", "Account or email used", "Where it is stored", "Access confirmed"], [
          "Domain registrar", "DNS (if separate)", "Website platform (Webflow, Squarespace, WordPress or other)", "Figma", "Google Analytics",
          "Google Search Console", "Google Tag Manager", "Google Business Profile", "GHL sub-account", "Email sending (Mailgun or LC Email)",
          "Social accounts", "Other",
        ], { 4: "Yes / No" }),
      ],
    },
    {
      title: "Links and assets",
      blocks: [
        { heading: "Links and assets" },
        { label: "Client links" },
        links([
          ["Drive folder", "driveFolder"],
          ["Live website", "website"],
          ["Staging site", "staging"],
          ["Brand guide", ""],
          ["Google Business Profile", ""],
          ["Social pages", "", "One line each"],
          ["Google Analytics", ""],
          ["Google Search Console", ""],
        ], a),
        { label: "Files from the client" },
        grid(["File", "Received or pending", "Location"], [
          "Logo (vector and PNG)", "Brand guide (colors, fonts)", "Photos and videos", "Testimonials and reviews", "Service or product list", "Other",
        ], { 1: "Received / Pending" }),
      ],
    },
  ];
}

const SERVICE_DETAILS = {
  Website: [
    ["Platform we are building on", "platform", "Webflow / Squarespace / WordPress / Other"],
    ["Previous platform", "", "WordPress / Wix / Squarespace / Other / None"],
    ["Build type", "", "New site / Redesign / Migration / Updates only"],
    ["Pages", "", "List"],
    ["CMS collections", "", "Blog, services, team and so on"],
    ["Forms and where submissions go", ""],
    ["Integrations", "", "GHL, booking, chat, analytics"],
    ["Ecommerce", "", "Yes / No"],
    ["Languages", ""],
    ["Domain and DNS owner", "", "Client / Us"],
    ["Platform plan and account owner", "", "Client / Us"],
    ["Redirects needed", "", "Yes / No, link to sheet"],
    ["Launch checklist", "", "Link"],
  ],
  Design: [
    ["Deliverables", "", "Website UI / Logo / Brand kit / Social / Ads / Other"],
    ["Existing brand guide", "", "Yes / No"],
    ["Styles the client likes", "", "Links"],
    ["Styles the client dislikes", ""],
    ["Screen sizes to design", "", "Desktop / Tablet / Mobile"],
    ["Revision rounds agreed", ""],
    ["Approved so far", "", "Wireframe / Design / Final"],
  ],
  SEO: [
    ["SEO file", "seoFile", "Link"],
    ["SEO type", "", "Local / National / Ecommerce"],
    ["Target locations", ""],
    ["Focus keywords or topics", ""],
    ["Deliverables", "", "Audit / On-page / Content / Technical / GBP / Link building / Reporting"],
    ["Starting traffic and rankings saved", "", "Yes / No, date"],
    ["Reporting frequency and format", ""],
    ["Content calendar", "", "Link"],
  ],
  GHL: [
    ["GHL file", "", "Link"],
    ["Sub-account name and ID", ""],
    ["Snapshot used", ""],
    ["Pipelines and stages", ""],
    ["Funnels or websites", ""],
    ["Forms and surveys", ""],
    ["Calendars", ""],
    ["Automations and workflows", ""],
    ["Phone number and A2P registration", "", "Done / Pending / Not needed"],
    ["Email domain and sending setup", "", "Done / Pending"],
    ["Integrations", "", "Website forms, Zapier, Stripe"],
    ["Users who need access", ""],
  ],
};

/** The project's own tab, with its sections as tabs underneath. `a.services` is a list. */
export function projectTab(a) {
  const services = BRIEF_SERVICES.filter((s) => (a.services || []).includes(s));
  const text = { ...a, services: services.join(", ") };
  return {
    title: a.projectName,
    blocks: [
      { heading: a.projectName },
      { text: "The details are in the tabs under this one. Tasks stay in the dashboard and Trello." },
    ],
    children: [
      {
        title: "Overview",
        blocks: [
          { heading: "Overview" },
          fields([
            ["Project name", "projectName"],
            ["Project type", "projectType", "One-time / Monthly retainer / Mixed"],
            ["Services in scope", "services", BRIEF_SERVICES.join(" / ")],
            ["Start date", "startDate"],
            ["Target launch or due date", "dueDate"],
            ...(a.projectType === "One-time" ? [] : [["Retainer cycle", "retainerCycle"]]),
            ["Project summary", "summary", "2 to 3 sentences: what we are doing and why"],
          ], text),
          { label: "Project links" },
          links([
            ["Dashboard project", "dashboardLink"],
            ["Figma file", "figma"],
            ["Sitemap", "sitemap"],
            ["Website copy document", "copyDoc"],
            ["GHL sub-account", "ghlLink"],
            ["SEO file", "seoFile"],
            ["Supertool audit", "auditLink"],
            ["Seekr report", "seekrLink"],
            ["Proposal file (if applicable)", "proposal"],
          ], text),
          { label: "Meeting notes" },
          { text: "One row per meeting, newest first." },
          grid(["Date", "Meeting", "Who joined", "Notes link", "Recording link (if any)"], [""]),
        ],
      },
      {
        title: "Goals",
        blocks: [
          { heading: "Goals" },
          ...[["Primary goal", "goal"], ["Secondary goals", "goals2"], ["How we measure success", "success"], ["What the client does not want", "avoid"]]
            .flatMap(([label, key]) => [{ label }, items(a[key])]),
        ],
      },
      {
        title: "Team and scope",
        blocks: [
          { heading: "Team and scope" },
          { label: "Team" },
          fields(TEAM_ROLES.map(([key, label]) => [label, key]), text, ["Role", "Name"]),
          { label: "In scope" },
          items(a.inScope),
          { label: "Out of scope" },
          items(a.outScope),
          { label: "Key dates" },
          grid(["Milestone", "Date", "Owner"], ["Kickoff", "Assets received", "Design approved", "Launch or handover"]),
          { label: "Good to know" },
          bullets([["Special requirements", ""], ["Waiting on", ""], ["Risks and open questions", ""]], text),
        ],
      },
      {
        title: "Service details",
        blocks: [
          { heading: "Service details" },
          ...(services.length ? services.flatMap((s) => [{ label: s }, fields(SERVICE_DETAILS[s], text)]) : [{ text: "No services were picked when this brief was made." }]),
        ],
      },
      {
        title: "Notes",
        blocks: [
          { heading: "Notes" },
          { text: "Newest first." },
          grid(["Date", "Note or decision", "Added by"], [""]),
        ],
      },
    ],
  };
}

/** A retainer's tab for one month, under the project's tab. */
export function monthTab(title) {
  return {
    title,
    blocks: [
      { heading: title },
      { label: "This month's deliverables" },
      grid(["Deliverable", "Owner", "Due date", "Done or not"], ["", "", ""]),
      { label: "Work done" },
      items(""),
      { label: "Results or report link" },
      items(""),
      { label: "Waiting on" },
      items(""),
      { label: "Notes for the month" },
      items(""),
    ],
  };
}
