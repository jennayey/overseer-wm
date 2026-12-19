// Google Drive through the team's Apps Script web app (moved from Rover-Dashboard).
// Shared so Seekr and Supertool can upload scan files to a project's folder later.
//
// env needs DRIVE_SCRIPT_URL (the web app URL ending in /exec) and DRIVE_SECRET.

export class DriveError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function driveConfigured(env) {
  return !!(env.DRIVE_SCRIPT_URL && env.DRIVE_SECRET);
}

/** Calls one Apps Script action and returns its JSON answer (which always has ok: true). */
export async function driveCall(env, action, payload = {}) {
  if (!driveConfigured(env)) throw new DriveError(500, "Server is missing settings: DRIVE_SCRIPT_URL, DRIVE_SECRET");
  let res;
  try {
    res = await fetch(env.DRIVE_SCRIPT_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "content-type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ secret: env.DRIVE_SECRET, action, ...payload }),
    });
  } catch (e) {
    throw new DriveError(502, `Could not reach the Google Apps Script: ${e.message}`);
  }
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new DriveError(502, `The Google Apps Script did not answer correctly (${res.status}). Check DRIVE_SCRIPT_URL and that the web app is deployed with access "Anyone".`);
  }
  if (!data.ok) {
    const hint = data.error === "Unknown action" ? " Paste the latest packages/drive/apps-script/Code.gs into Apps Script and deploy a new version." : "";
    throw new DriveError(502, `Google Drive: ${data.error || "unknown error"}.${hint}`);
  }
  return data;
}
