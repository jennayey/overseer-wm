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

/** What goes in each folder, for the README in every client's folder. Plain letters only: Drive's preview can garble others. */
const FOLDER_NOTES = {
  "00 Documentation": "Checklists, trackers, meeting notes, Webflow build notes and GHL workflow maps.",
  "00 Documentation/Proposals": "Proposals for this client. Supertool saves them here.",
  "00 Documentation/SOW": "The signed scope of work and any changes to it.",
  "01 Client files": "Anything the client sends us: photos, documents, old content.",
  "02 Research and audits": "Audits, competitor and keyword research, backups of the old site. Supertool scans are saved here. The SEO spreadsheet goes here too, unless the client has a monthly blog retainer.",
  "03 Design and assets": "Mockups, website images, icons, blog banners and videos.",
  "04 Website Content (Blogs and Copy)": "Page copy, blog drafts and meta descriptions.",
  "05 QA": "Lists of fixes and test results. Seekr scans are saved here.",
  "06 Handoff": "What the client gets at the end: guides, final files and the handoff document.",
};

/** Where Supertool's proposals go: in the project they are for, or in _outreach when there is none. */
export const PROPOSALS_FOLDER = "00 Documentation/Proposals";
export const OUTREACH_FOLDER = "_outreach";

export const README_NAME = "README - What goes in each folder.txt";

/** The text of that README. It lists the folders above, so a new folder needs a note in FOLDER_NOTES. */
export function readmeText() {
  const paths = [...new Set(PROJECT_FOLDERS.flatMap((x) => x.split("/").map((_, i, parts) => parts.slice(0, i + 1).join("/"))))];
  const lines = paths.map((x) => {
    const depth = x.split("/").length;
    return `${"    ".repeat(depth)}${x.split("/").pop()}\r\n${"    ".repeat(depth + 1)}${FOLDER_NOTES[x]}`;
  });
  return [
    "WHAT GOES IN EACH FOLDER",
    "",
    "IN THE CLIENT'S FOLDER",
    "",
    "    Client brief (Google Doc)\r\n        Client details, links, goals and notes. One document for all their projects.",
    "",
    "    Brand\r\n        Logos, fonts, colors and brand guidelines. Shared by all their projects.",
    "",
    "    One folder for each project, named with its year and month\r\n        For example: 2027-01 Website redesign",
    "",
    "IN EACH PROJECT FOLDER",
    "",
    lines.join("\r\n\r\n"),
    "",
    "MONTHLY RETAINERS",
    "",
    "    The project also has a folder for each month, for example 2027-01 January.",
    "    Put that month's blogs and reports there.",
    "    The SEO spreadsheet stays at the top of the project folder.",
    "",
    "GOOD TO KNOW",
    "",
    "    Keep the folder names as they are. Overseer looks for them by name.",
    "    An empty folder is fine. It means nothing is needed there yet.",
    "    Don't keep passwords in Drive files.",
    "",
  ].join("\r\n");
}
