import { renderAdsProposal } from "./render-ads.ts"
import { renderAuditProposal } from "./render-audit.ts"
import { renderWebsiteProposal } from "./render-website.ts"
import type { Html } from "./edit.ts"
import type { Partner, ProposalData, ProposalSite, ProposalType } from "./types.ts"

/** Draws a proposal. defaults is the text shown for fields that are still empty (see applyEdit). */
export function renderProposal(
  type: ProposalType,
  data: ProposalData,
  opts: { site?: ProposalSite | null; partner?: Partner | null },
): { pages: Html[]; defaults: Record<string, string> } {
  const ctx = { site: opts.site ?? null, partner: opts.partner ?? null, defaults: {} as Record<string, string> }
  const draw = { audit: renderAuditProposal, website: renderWebsiteProposal, ads: renderAdsProposal }[type]
  return { pages: draw(data, ctx), defaults: ctx.defaults }
}

export function proposalTitle(type: ProposalType, data: ProposalData): string {
  const f = data.fields
  return String((type === "website" ? f.businessName : f.clientName) || "").trim() || "Untitled proposal"
}

export function proposalFileName(type: ProposalType, data: ProposalData): string {
  const name = proposalTitle(type, data).replace(/[^\p{L}\p{N} _.-]+/gu, "").trim().replace(/\s+/g, "-") || "Proposal"
  return `${name}-${{ audit: "Proposal", website: "Website-Proposal", ads: "Paid-Ads-Proposal" }[type]}.pdf`
}
