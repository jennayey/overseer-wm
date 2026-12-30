/**
 * Google Apps Script web app for the project dashboard. Runs as YOUR Google
 * account and does three things:
 *   1. Creates client folders, with a folder for each project, in Google Drive.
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
const PROSPECTS_FOLDER = '_prospects'; // clients who haven't signed yet
const API_VERSION = 5;

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.secret !== SECRET) return reply({ ok: false, error: 'Not allowed' });

    switch (body.action) {
      case 'version':
        return reply({ ok: true, version: API_VERSION });
      case 'createFolder':
        return reply(createFolder(body));
      case 'createProjectFolder':
        return reply(createProjectFolder(body));
      case 'signClient':
        return reply(signClient(body));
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

// Used by dashboards from before client folders.
function createFolder(body) {
  const name = String(body.name || '').trim().slice(0, 100);
  if (!name) return { ok: false, error: 'Missing folder name' };
  const parent = parentFolder(body.parentId);
  const existing = parent.getFoldersByName(name);
  const folder = existing.hasNext() ? existing.next() : parent.createFolder(name);
  (Array.isArray(body.subfolders) ? body.subfolders : []).forEach(function (path) {
    // "02 Assets/Logos" makes a nested folder.
    openPath(folder, path);
  });
  return { ok: true, id: folder.getId(), url: folder.getUrl() };
}

// Parent folder: from the dashboard's Settings page (can be a shared drive
// or a folder inside one), else PARENT_FOLDER_ID, else the top of My Drive.
function parentFolder(id) {
  const parentId = String(id || PARENT_FOLDER_ID || '').trim();
  try {
    return parentId ? DriveApp.getFolderById(parentId) : DriveApp.getRootFolder();
  } catch (e) {
    throw new Error('Cannot open the Drive parent folder. Check the link in Settings and that your Google account can add files there');
  }
}

// Names that differ only in capitals or spaces are the same client.
function clientKey(name) {
  return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function findClient_(parent, client) {
  const key = clientKey(client);
  const all = parent.getFolders();
  while (key && all.hasNext()) {
    const f = all.next();
    if (clientKey(f.getName()) === key) return f;
  }
  return null;
}

function findProspect_(root, client) {
  const waiting = root.getFoldersByName(PROSPECTS_FOLDER);
  return waiting.hasNext() ? findClient_(waiting.next(), client) : null;
}

// The client's own folder. Signed clients sit at the top of the parent folder and unsigned
// ones in _prospects. It looks in both places first, so a client never gets two folders.
// It takes no lock: the caller holds it.
function clientFolder_(parentId, client, prospect) {
  if (!clientKey(client)) throw new Error('Missing client name');
  const root = parentFolder(parentId);
  const found = findClient_(root, client) || findProspect_(root, client);
  if (found) return found;
  const home = prospect ? openPath(root, PROSPECTS_FOLDER) : root;
  return home.createFolder(String(client).trim().replace(/\s+/g, ' ').slice(0, 100));
}

// Moves a client's folder from _prospects to the top. It keeps its id, so links still work.
// A folder that is anywhere else stays where it is.
function leaveProspects_(root, folder) {
  const parents = folder.getParents();
  if (!parents.hasNext() || parents.next().getName() !== PROSPECTS_FOLDER) return false;
  if (findClient_(root, folder.getName())) {
    throw new Error('There are two folders named "' + folder.getName() + '": one at the top and one in ' + PROSPECTS_FOLDER + '. Merge them in Drive, then try again');
  }
  folder.moveTo(root);
  return true;
}

// body: { parentId, client, prospect, name, date, topFolders, clientFolders, folders }
// Makes <Client>/<YYYY-MM name>/ and every folder in it. Folders that exist are reused.
function createProjectFolder(body) {
  const name = String(body.name || '').trim().slice(0, 100);
  if (!name) return { ok: false, error: 'Missing folder name' };
  return locked_(function () {
    const root = parentFolder(body.parentId);
    (body.topFolders || []).forEach(function (path) { openPath(root, path); });
    const client = clientFolder_(body.parentId, body.client, body.prospect);
    // A new project for someone in _prospects means they signed.
    if (!body.prospect) leaveProspects_(root, client);
    (body.clientFolders || []).forEach(function (path) { openPath(client, path); });
    const month = Utilities.formatDate(body.date ? new Date(body.date) : new Date(), Session.getScriptTimeZone(), 'yyyy-MM');
    const title = month + ' ' + name;
    const existing = client.getFoldersByName(title);
    const folder = existing.hasNext() ? existing.next() : client.createFolder(title);
    (body.folders || []).forEach(function (path) { openPath(folder, path); });
    return { ok: true, id: folder.getId(), url: folder.getUrl(), clientId: client.getId(), clientUrl: client.getUrl() };
  });
}

// body: { parentId, clientFolderId, client }. Without a folder to move it changes nothing.
function signClient(body) {
  return locked_(function () {
    const root = parentFolder(body.parentId);
    let folder = null;
    try {
      if (body.clientFolderId) folder = DriveApp.getFolderById(body.clientFolderId);
    } catch (e) { /* it was deleted, look for it by name */ }
    folder = folder || findProspect_(root, body.client);
    return { ok: true, moved: folder ? leaveProspects_(root, folder) : false };
  });
}

function locked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

// Walks a path like "00 Documentation/SOW" inside a folder and makes the parts that are missing.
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
  const folder = locked_(function () { return openPath(root, body.path); });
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
