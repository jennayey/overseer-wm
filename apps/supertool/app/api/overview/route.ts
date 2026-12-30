import { answer } from "@/lib/server/http"
import { listAudits, listProposals } from "@/lib/server/store"

/** Scans and proposals for the Overseer home, which shows every tool together. */
export const GET = () =>
  answer(async () => {
    const [audits, proposals] = await Promise.all([listAudits(), listProposals()])
    return {
      audits: audits.map(({ id, host, status, total, failLabel, createdAt, finishedAt, proposalId }) => ({ id, host, status, total, failLabel, createdAt, finishedAt, proposalId })),
      proposals: proposals.map(({ id, title, readyAt, updatedAt }) => ({ id, title, readyAt, updatedAt })),
    }
  })
