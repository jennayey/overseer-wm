/**
 * Google Apps Script web app for the project dashboard. Runs as YOUR Google
 * account and does three things:
 *   1. Creates project folders (and their subfolders) in Google Drive.
 *   2. Saves the dashboard's settings, projects and tasks in one private
 *      file in your Drive: "Rover Dashboard Data (do not delete).json".
 *   3. Saves scan reports from Seekr and Supertool in a project's folder.
 *
 * Setup (once):
 * 1. Paste this whole file into your Apps Script project (replace everything).
 * 2. Set SECRET below to a long random string. Use the SAME value as
 *    DRIVE_SECRET in the dashboard's .env.local / hosting settings.
 * 3. Where project folders go is set on the dashboard's Settings page
 *    ("Drive parent folder"), and can be a shared drive. PARENT_FOLDER_ID
 *    below is only a fallback. Empty everywhere = top of your My Drive.
 * 4. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *    Copy the Web app URL (ends in /exec): that is DRIVE_SCRIPT_URL.
 *
 * After changing this code: Deploy > Manage deployments > pencil icon >
 * Version: New version > Deploy. The URL stays the same.
 *
 * Only callers that know SECRET can use it.
 */

const SECRET = 'PASTE_A_LONG_RANDOM_SECRET_HERE';
const PARENT_FOLDER_ID = ''; // optional fallback, see step 3

const DATA_FILE_NAME = 'Rover Dashboard Data (do not delete).json';
const API_VERSION = 4;

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.secret !== SECRET) return reply({ ok: false, error: 'Not allowed' });

    switch (body.action) {
      case 'version':
        return reply({ ok: true, version: API_VERSION });
      case 'createFolder':
        return reply(createFolder(body));
      case 'saveFile':
        return reply(saveFile(body));
      case 'getData':
        return reply({ ok: true, version: API_VERSION, data: readData() });
      case 'saveSettings':
        return reply(change(function (data) { data.settings = body.settings || {}; }));
      case 'createProject':
        return reply(change(function (data) {
          if (!body.project || !body.project.id) throw new Error('Missing project');
          data.projects.push(body.project);
        }));
      case 'updateProject':
        return reply(change(function (data) {
          const p = findProject(data, body.id);
          Object.keys(body.fields || {}).forEach(function (k) {
            if (k !== 'id' && k !== 'tasks') p[k] = body.fields[k];
          });
          return p;
        }));
      case 'addTasks':
        return reply(change(function (data) {
          const p = findProject(data, body.id);
          p.tasks = (p.tasks || []).concat(body.tasks || []);
          return p;
        }));
      case 'updateTasks':
        // body.updates: [{ taskId, fields }]
        return reply(change(function (data) {
          const p = findProject(data, body.id);
          (body.updates || []).forEach(function (u) {
            const t = (p.tasks || []).find(function (x) { return x.id === u.taskId; });
            if (!t) return;
            Object.keys(u.fields || {}).forEach(function (k) { if (k !== 'id') t[k] = u.fields[k]; });
          });
          return p;
        }));
      case 'deleteTask':
        return reply(change(function (data) {
          const p = findProject(data, body.id);
          p.tasks = (p.tasks || []).filter(function (x) { return x.id !== body.taskId; });
          return p;
        }));
      default:
        return reply({ ok: false, error: 'Unknown action' });
    }
  } catch (err) {
    return reply({ ok: false, error: String((err && err.message) || err) });
  }
}

function doGet() {
  return reply({ ok: true, message: 'Project dashboard service is running.', version: API_VERSION });
}

// ---------- folders ----------

function createFolder(body) {
  const name = String(body.name || '').trim().slice(0, 100);
  if (!name) return { ok: false, error: 'Missing folder name' };
  // Parent folder: from the dashboard's Settings page (can be a shared drive
  // or a folder inside one), else PARENT_FOLDER_ID, else the top of My Drive.
  const parentId = String(body.parentId || PARENT_FOLDER_ID || '').trim();
  let parent;
  try {
    parent = parentId ? DriveApp.getFolderById(parentId) : DriveApp.getRootFolder();
  } catch (e) {
    return { ok: false, error: 'Cannot open the Drive parent folder. Check the link in Settings and that your Google account can add files there' };
  }
  const existing = parent.getFoldersByName(name);
  const folder = existing.hasNext() ? existing.next() : parent.createFolder(name);
  (Array.isArray(body.subfolders) ? body.subfolders : []).forEach(function (path) {
    // "02 Assets/Logos" makes a nested folder.
    openPath(folder, path);
  });
  return { ok: true, id: folder.getId(), url: folder.getUrl() };
}

// Walks a path like "06-qa/scans" inside a folder and makes the parts that are missing.
function openPath(folder, path) {
  let current = folder;
  String(path || '').split('/').forEach(function (part) {
    part = part.trim().slice(0, 120);
    if (!part) return;
    const found = current.getFoldersByName(part);
    current = found.hasNext() ? found.next() : current.createFolder(part);
  });
  return current;
}

// Saves one report file. body: { folderId, path, name, mimeType, data (base64) }.
// It always adds a new file and never replaces one.
function saveFile(body) {
  let root;
  try {
    root = DriveApp.getFolderById(String(body.folderId || ''));
  } catch (e) {
    return { ok: false, error: 'Cannot open the project folder. Check that your Google account can add files there' };
  }
  const name = String(body.name || '').trim().slice(0, 200);
  if (!name || !body.data) return { ok: false, error: 'Missing file' };
  // The three files of a report arrive one by one; the lock keeps them in one folder.
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let folder;
  try { folder = openPath(root, body.path); } finally { lock.releaseLock(); }
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(body.data), String(body.mimeType || 'application/octet-stream'), name));
  return { ok: true, fileUrl: file.getUrl(), folderUrl: folder.getUrl() };
}

// ---------- data file ----------

function dataFile() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('DATA_FILE_ID');
  if (id) {
    try {
      const f = DriveApp.getFileById(id);
      if (!f.isTrashed()) return f;
    } catch (e) { /* file was deleted, make a new one below */ }
  }
  const found = DriveApp.getFilesByName(DATA_FILE_NAME);
  const file = found.hasNext() ? found.next() : DriveApp.createFile(DATA_FILE_NAME, '{}', 'application/json');
  props.setProperty('DATA_FILE_ID', file.getId());
  return file;
}

function readData() {
  const text = dataFile().getBlob().getDataAsString() || '{}';
  let data;
  try { data = JSON.parse(text); } catch (e) { data = {}; }
  data.projects = Array.isArray(data.projects) ? data.projects : [];
  return data;
}

function writeData(data) {
  dataFile().setContent(JSON.stringify(data, null, 1));
}

function findProject(data, id) {
  const p = data.projects.find(function (x) { return x.id === id; });
  if (!p) throw new Error('Project not found');
  return p;
}

// Read, change and save the data file while holding a lock,
// so two people saving at once don't overwrite each other.
function change(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const data = readData();
    const result = fn(data);
    writeData(data);
    return { ok: true, project: result || null };
  } finally {
    lock.releaseLock();
  }
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
