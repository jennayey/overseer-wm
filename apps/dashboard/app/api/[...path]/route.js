// Next.js API route: every /api/* request goes to the shared core.
// API keys stay on the server (environment variables on Netlify or Vercel).
import { handle } from "../../../lib/core.js";

export const dynamic = "force-dynamic";
// Saving a proposal waits for Supertool to make the PDF and for Google to store it.
export const maxDuration = 120;

const run = (request) => handle(request, process.env);
export const GET = run;
export const POST = run;
export const PATCH = run;
export const PUT = run;
export const DELETE = run;
