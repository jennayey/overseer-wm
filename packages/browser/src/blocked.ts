/**
 * Bot block detector and navigation error explainer (moved from Supertool), shared by
 * Seekr and Supertool. Tells the team when a site shows the scanner a challenge page
 * instead of the real site, so the report is not full of false issues.
 */

export interface Blocked {
  type: "cloudflare" | "bot-blocked" | "geo-restricted" | "waf-blocked"
  label: string
  detail: string
}

export function detectBlockedSite(html: string): Blocked | null {
  if (!html || html.length < 50) return null
  const title = ((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "").toLowerCase()

  // Only a real challenge page counts: plenty of normal sites sit behind Cloudflare's CDN.
  if (
    /checking\s+(if\s+the\s+site\s+connection\s+is\s+secure|your\s+browser)/i.test(html) ||
    /performing\s+security\s+verification/i.test(html) ||
    /cf-challenge-running|cf_chl_opt|managed-challenge/i.test(html) ||
    (title.includes("just a moment") && /cloudflare|cf-/i.test(html)) ||
    (title.includes("attention required") && /cloudflare/i.test(html))
  ) {
    return { type: "cloudflare", label: "Cloudflare security challenge", detail: "The site is behind a Cloudflare challenge, so the scanner saw the challenge page instead of the site." }
  }

  // A CAPTCHA on a contact form is normal, so only flag it on a short page.
  const bodyText = ((html.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [])[1] || "").replace(/<[^>]+>/g, "").trim()
  if (
    title.includes("access denied") ||
    title.includes("403 forbidden") ||
    /you have been blocked|automated access|bot.?detect|human verification required/i.test(html) ||
    /please verify you are a human|prove you.?re not a robot/i.test(html) ||
    (/captcha/i.test(html) && bodyText.length < 3000 && (/<form/i.test(html) || /challenge/i.test(html)))
  ) {
    return { type: "bot-blocked", label: "Bot protection detected", detail: "The site's bot protection blocked the scanner." }
  }

  if (
    /geo.?restrict|region.?restrict|not available in your (region|country|area)/i.test(html) ||
    /access .{0,40} restricted .{0,40} location/i.test(html)
  ) {
    return { type: "geo-restricted", label: "Geo-restricted or VPN required", detail: "The site is not available from the scanner's location." }
  }

  if (/sucuri.?website.?firewall|sucuri.?cloudproxy/i.test(html) || /this request was blocked by .{0,40} security rules/i.test(html)) {
    return { type: "waf-blocked", label: "Web application firewall block", detail: "A web application firewall blocked the scan." }
  }
  return null
}

/** Plain words for a failed page load. */
export function explainNavigationError(message: string): string | null {
  const msg = message.toLowerCase()
  if (/dns|getaddrinfo|enotfound|err_name_not_resolved/.test(msg)) return "The domain does not resolve. It may be misspelled or its DNS records may be missing."
  if (/timeout|timedout/.test(msg)) return "The server did not respond in time. It may be down or very slow."
  if (/econnrefused|connection refused|err_connection_refused/.test(msg)) return "The server refused the connection."
  if (/ssl|cert|tls/.test(msg)) return "The site's SSL certificate is invalid or expired."
  if (/econnreset|connection reset|err_connection_reset/.test(msg)) return "The server reset the connection."
  return null
}
