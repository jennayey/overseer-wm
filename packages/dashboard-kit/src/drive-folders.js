// The Google Drive layout every new project and prospect gets. Change names here.
// Folders that already exist in Drive are never renamed or moved by a change in this file.
//
//   _prospects/              clients who haven't signed yet, same shape as below
//   _outreach/               cold proposals to companies who aren't prospects yet
//   _archive/  _team/
//   <Client>/
//     Brand/
//     <YYYY-MM Name>/ with PROJECT_FOLDERS, one for each project
//
// "_prospects" is also written in packages/drive/apps-script/Code.gs, which looks for clients there.

export const TOP_FOLDERS = ["_prospects", "_outreach", "_archive", "_team"];

export const CLIENT_FOLDERS = ["Brand"];

/** Every project gets all of these, whatever the service. Use / for a folder inside a folder. */
export const PROJECT_FOLDERS = [
  "00 Documentation/Proposals",
  "00 Documentation/SOW",
  "01 Client files",
  "02 Research and audits",
  "03 Design and assets",
  "04 Website Content (Blogs and Copy)",
  "05 QA",
  "06 Handoff",
];

/** Where each tool's scan files go inside a project's folder. */
export const SCAN_FOLDERS = { supertool: "02 Research and audits", seekr: "05 QA" };
