/**
 * Google Apps Script web app for the project dashboard. Runs as YOUR Google
 * account and does four things:
 *   1. Creates client folders, with a folder for each project, in Google Drive.
 *   2. Saves the dashboard's settings, projects and tasks in one private
 *      file in your Drive: "Rover Dashboard Data (do not delete).json".
 *   3. Saves scan reports from Seekr and Supertool in a project's folder.
 *   4. Makes each client's brief as a Google Doc with tabs, and adds project
 *      tabs, month tabs and notes to it. It only adds, it never changes your team's text.
 *
 * Setup (once):
 * 1. Paste this whole file into your Apps Script project (replace everything).
 * 2. Set SECRET below to a long random string. Use the SAME value as
 *    DRIVE_SECRET in the dashboard's .env.local / hosting settings.
 * 3. Where project folders go is set on the dashboard's Settings page
 *    ("Drive parent folder"), and can be a shared drive. PARENT_FOLDER_ID
 *    below is only a fallback. Empty everywhere = top of your My Drive.
 * 4. Services (+ in the left menu) > Google Docs API > Add. Then pick
 *    "checkBriefSetup" in the bar at the top, click Run, and allow access.
 *    The log should end with "All set".
 * 5. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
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
const API_VERSION = 8;

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.secret !== SECRET) return reply({ ok: false, error: 'Not allowed' });

    switch (body.action) {
      case 'version':
        return reply({ ok: true, version: API_VERSION });
      case 'createFolder':
        return reply(createFolder(body));
      case 'createClientFolder':
        return reply(createClientFolder(body));
      case 'createProjectFolder':
        return reply(createProjectFolder(body));
      case 'signClient':
        return reply(signClient(body));
      case 'saveFile':
        return reply(saveFile(body));
      case 'createBrief':
        return reply(createBrief(body));
      case 'addBriefNote':
        return reply(addBriefNote(body));
      case 'addBriefMonth':
        return reply(addBriefMonth(body));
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
// The dashboard sends the folder's id when it knows it, which also finds a folder that was renamed.
// It takes no lock: the caller holds it.
function clientFolder_(parentId, client, prospect, knownId) {
  if (!clientKey(client)) throw new Error('Missing client name');
  const root = parentFolder(parentId);
  try {
    const known = knownId ? DriveApp.getFolderById(knownId) : null;
    if (known && !known.isTrashed()) return known;
  } catch (e) { /* it was deleted, look for it by name */ }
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

// body: { parentId, client, clientFolderId, prospect, topFolders, clientFolders }
// Makes <Client>/ and the folders every client has, before there is a project. Folders that exist are reused.
function createClientFolder(body) {
  return locked_(function () {
    const client = openClient_(body);
    return { ok: true, id: client.getId(), url: client.getUrl() };
  });
}

function openClient_(body) {
  const root = parentFolder(body.parentId);
  (body.topFolders || []).forEach(function (path) { openPath(root, path); });
  const client = clientFolder_(body.parentId, body.client, body.prospect, body.clientFolderId);
  // Not a prospect means they signed, so their folder doesn't wait in _prospects.
  if (!body.prospect) leaveProspects_(root, client);
  (body.clientFolders || []).forEach(function (path) { openPath(client, path); });
  return client;
}

// body: { parentId, client, clientFolderId, prospect, name, date, topFolders, clientFolders, folders }
// Makes <Client>/<YYYY-MM name>/ and every folder in it. Folders that exist are reused.
function createProjectFolder(body) {
  const name = String(body.name || '').trim().slice(0, 100);
  if (!name) return { ok: false, error: 'Missing folder name' };
  return locked_(function () {
    const client = openClient_(body);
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

// ---------- client briefs (one Google Doc per client, one tab per project) ----------
//
// What goes in the tabs comes from the dashboard (config/brief.js), so a change to the
// brief doesn't need a new script. A tab is { title, blocks }, and a block is one of
// { heading }, { label }, { text }, { list: [text or { label, text }] }, { table: [rows] }.

const MAX_TABS = 100; // Google's limit for one document

// body: { id, client, clientFolderId, docTitle, parentId, prospect, clientTabs: [tab], projectTab: tab + children: [tab] }
function createBrief(body) {
  needDocsService();
  return change(function (data) {
    const p = findProject(data, body.id);
    const key = clientKey(body.client);
    if (!key) throw new Error('Pick a client first');

    // This project already has its tab: hand back the link and change nothing.
    if (isLiveFile(p.briefDocId) && findTab(readTabs(p.briefDocId), p.briefTabId)) {
      p.briefUrl = briefLink(p.briefDocId, p.briefTabId);
      return p;
    }

    const same = data.projects.find(function (x) {
      return x.briefDocId && clientKey(x.briefClient) === key && isLiveFile(x.briefDocId);
    });
    let docId = same ? same.briefDocId : '';
    let newFile = null;
    let projectTabId = '';
    try {
      const fills = [];
      let rootCount;
      if (docId) {
        const tabs = readTabs(docId);
        rootCount = tabs.length;
        if (countTabs(tabs) + 1 + body.projectTab.children.length > MAX_TABS) {
          throw new Error("This client's brief is at Google's limit of " + MAX_TABS + ' tabs. Move old tabs to another doc first');
        }
      } else {
        const doc = DocumentApp.create(String(body.docTitle || body.client).slice(0, 200));
        docId = doc.getId();
        newFile = DriveApp.getFileById(docId);
        const firstTabId = doc.getTabs()[0].getId();
        doc.saveAndClose();
        newFile.moveTo(clientFolder_(body.parentId, body.client, body.prospect, body.clientFolderId));
        Docs.Documents.batchUpdate({ requests: [{
          updateDocumentTabProperties: { tabProperties: { tabId: firstTabId, title: tabTitle(body.clientTabs[0].title) }, fields: 'title' }
        }] }, docId);
        const ids = [firstTabId].concat(addTabs(docId, body.clientTabs.slice(1), '', 1));
        body.clientTabs.forEach(function (t, i) { fills.push({ id: ids[i], blocks: t.blocks }); });
        rootCount = ids.length;
      }

      projectTabId = addTabs(docId, [body.projectTab], '', rootCount)[0];
      fills.push({ id: projectTabId, blocks: body.projectTab.blocks });
      const childIds = addTabs(docId, body.projectTab.children, projectTabId, 0);
      body.projectTab.children.forEach(function (t, i) { fills.push({ id: childIds[i], blocks: t.blocks }); });

      const doc = DocumentApp.openById(docId);
      fills.forEach(function (f) { fillTab(doc.getTab(f.id).asDocumentTab().getBody(), f.blocks); });
      doc.saveAndClose();
      styleTabs_(docId, fills.map(function (f) { return f.id; }));

      const notesAt = body.projectTab.children.findIndex(function (t) { return t.title === 'Notes'; });
      p.briefDocId = docId;
      p.briefTabId = projectTabId;
      p.briefNotesTabId = notesAt < 0 ? '' : childIds[notesAt];
      p.briefClient = same ? same.briefClient : String(body.client).trim();
      p.briefUrl = briefLink(docId, projectTabId);
      return p;
    } catch (err) {
      // Take back only what this call made, so trying again starts clean.
      try {
        if (newFile) newFile.setTrashed(true);
        else if (projectTabId) Docs.Documents.batchUpdate({ requests: [{ deleteTab: { tabId: projectTabId } }] }, docId);
      } catch (e) { /* the first error is the one to show */ }
      throw err;
    }
  });
}

// Copies one dated note to the top of the project's Notes tab.
// body: { id, date, text, row: [date, note, added by] }
function addBriefNote(body) {
  needDocsService();
  return change(function (data) {
    const p = findProject(data, body.id);
    const note = (p.scanNotes || []).find(function (n) { return n.date === body.date && n.text === body.text; });
    if (!note) throw new Error('Note not found');
    if (note.inBrief) return p;
    if (!isLiveFile(p.briefDocId)) throw new Error('The brief is missing or in the trash');
    if (!findTab(readTabs(p.briefDocId), p.briefNotesTabId)) throw new Error("The project's Notes tab is missing from the brief");
    const doc = DocumentApp.openById(p.briefDocId);
    addNoteRow(doc.getTab(p.briefNotesTabId).asDocumentTab().getBody(), body.row);
    doc.saveAndClose();
    note.inBrief = true;
    return p;
  });
}

// Adds a month's tab under the project's own tab. body: { id, month: "2027-01", tab: { title, blocks } }
// A tab with that name is used as it is, so a month never gets two.
function addBriefMonth(body) {
  needDocsService();
  return change(function (data) {
    const p = findProject(data, body.id);
    const month = (p.months || []).find(function (m) { return m.month === body.month; });
    if (!month) throw new Error('Month not found');
    if (!isLiveFile(p.briefDocId)) throw new Error('The brief is missing or in the trash');
    const tabs = readTabs(p.briefDocId);
    const parent = findTab(tabs, p.briefTabId);
    if (!parent) throw new Error("The project's tab is missing from the brief");
    const children = parent.childTabs || [];
    const same = children.find(function (t) { return clientKey(t.tabProperties.title) === clientKey(body.tab.title); });
    if (same) {
      month.tabId = same.tabProperties.tabId;
      month.tabDocId = p.briefDocId;
      return p;
    }
    if (countTabs(tabs) + 1 > MAX_TABS) {
      throw new Error("This client's brief is at Google's limit of " + MAX_TABS + ' tabs. Move old tabs to another doc first');
    }
    const tabId = addTabs(p.briefDocId, [body.tab], p.briefTabId, children.length)[0];
    try {
      const doc = DocumentApp.openById(p.briefDocId);
      fillTab(doc.getTab(tabId).asDocumentTab().getBody(), body.tab.blocks);
      doc.saveAndClose();
      styleTabs_(p.briefDocId, [tabId]);
    } catch (err) {
      // Take back the empty tab, so trying again starts clean.
      try { Docs.Documents.batchUpdate({ requests: [{ deleteTab: { tabId: tabId } }] }, p.briefDocId); } catch (e) { /* the first error is the one to show */ }
      throw err;
    }
    month.tabId = tabId;
    month.tabDocId = p.briefDocId;
    return p;
  });
}

function addNoteRow(body, cells) {
  const table = body.getTables().find(function (t) {
    return t.getNumRows() > 0 && t.getRow(0).getNumCells() === cells.length && t.getCell(0, 0).getText().trim() === 'Date';
  });
  if (!table) {
    fillTable(body.appendTable([['Date', 'Note or decision', 'Added by'], cells]));
    return;
  }
  // The brief starts with one empty row. Use it before adding more.
  if (table.getNumRows() > 1) {
    const first = table.getRow(1);
    if (first.getNumCells() === cells.length && !first.getText().trim()) {
      cells.forEach(function (c, i) { first.getCell(i).setText(c); });
      return;
    }
  }
  const row = table.insertTableRow(1);
  cells.forEach(function (c) { row.appendTableCell(c); });
}

// Adds tabs next to each other, starting at the given place, and returns their ids in order.
function addTabs(docId, tabs, parentTabId, start) {
  if (!tabs.length) return [];
  const answer = Docs.Documents.batchUpdate({
    requests: tabs.map(function (t, i) {
      const props = { title: tabTitle(t.title), index: start + i };
      if (parentTabId) props.parentTabId = parentTabId;
      return { addDocumentTab: { tabProperties: props } };
    })
  }, docId);
  return answer.replies.map(function (r) { return r.addDocumentTab.tabProperties.tabId; });
}

function fillTab(body, blocks) {
  blocks.forEach(function (b) {
    if (b.heading) body.appendParagraph(b.heading).setHeading(DocumentApp.ParagraphHeading.HEADING1);
    else if (b.label) body.appendParagraph(b.label).setHeading(DocumentApp.ParagraphHeading.HEADING2);
    else if (b.text) body.appendParagraph(b.text).setHeading(DocumentApp.ParagraphHeading.NORMAL);
    else if (b.list) {
      b.list.forEach(function (item) {
        const label = item.label || '';
        const line = body.appendListItem(label ? label + ' ' + (item.text || '') : String(item)).setGlyphType(DocumentApp.GlyphType.BULLET);
        if (label) line.editAsText().setBold(0, label.length - 1, true);
      });
    } else if (b.table) fillTable(body.appendTable(b.table));
  });
  // A new tab starts with one empty line above everything.
  const first = body.getChild(0);
  if (body.getNumChildren() > 1 && first.getType() === DocumentApp.ElementType.PARAGRAPH && !first.asParagraph().getText()) body.removeChild(first);
}

// Shades the header row, marks it and the first column as labels, and turns web addresses into links.
function fillTable(table) {
  for (let r = 0; r < table.getNumRows(); r++) {
    const row = table.getRow(r);
    for (let c = 0; c < row.getNumCells(); c++) {
      const cell = row.getCell(c);
      const text = cell.getText();
      if (r === 0) {
        cell.setBackgroundColor('#f4f4f5');
        if (text) cell.editAsText().setBold(true);
      } else if (c === 0) {
        if (text) cell.editAsText().setBold(true);
      } else if (/^https?:\/\/\S+$/.test(text)) cell.editAsText().setLinkUrl(text);
    }
  }
}

// ---------- how a brief looks ----------
//
// Inter everywhere. Titles and labels are semibold and black, all other text is regular and
// gray, and every tab's title has a line under it. The look is set on the tab's own text
// styles, so what the team types later matches too.

const FONT = 'Inter';
const BLACK = { color: { rgbColor: { red: 0, green: 0, blue: 0 } } };
// Google drops pure black from single words and shows them in the gray of the text around them,
// so labels use the next darkest color, #010101.
const LABEL_BLACK = { color: { rgbColor: { red: 1 / 255, green: 1 / 255, blue: 1 / 255 } } };
const GRAY = { color: { rgbColor: { red: 0.4, green: 0.4, blue: 0.4 } } }; // #666666
const LINE = { color: { rgbColor: { red: 0.85, green: 0.85, blue: 0.85 } } };
const pt = function (n) { return { magnitude: n, unit: 'PT' }; };

// Styles new tabs once they are filled. Tabs the team already works in are never passed here.
function styleTabs_(docId, tabIds) {
  const part = 'tabProperties(tabId),documentTab(body(content))';
  const doc = Docs.Documents.get(docId, {
    includeTabsContent: true,
    fields: 'tabs(' + part + ',childTabs(' + part + ',childTabs(' + part + ')))'
  });
  let requests = [];
  tabIds.forEach(function (id) {
    requests = requests.concat(textStyles_(id), labelStyles_(id, findTab(doc.tabs, id).documentTab.body.content));
  });
  Docs.Documents.batchUpdate({ requests: requests }, docId);
}

function textStyles_(tabId) {
  const named = function (type, size, weight, color, above, below) {
    return { updateNamedStyle: {
      tabId: tabId,
      namedStyle: {
        namedStyleType: type,
        textStyle: { weightedFontFamily: { fontFamily: FONT, weight: weight }, fontSize: pt(size), foregroundColor: color, bold: false },
        paragraphStyle: { spaceAbove: pt(above), spaceBelow: pt(below) }
      },
      fields: 'namedStyleType,textStyle.weightedFontFamily,textStyle.fontSize,textStyle.foregroundColor,textStyle.bold,paragraphStyle.spaceAbove,paragraphStyle.spaceBelow'
    } };
  };
  return [
    named('NORMAL_TEXT', 11, 400, GRAY, 0, 0),
    named('HEADING_1', 20, 600, BLACK, 0, 14),
    named('HEADING_2', 14, 600, BLACK, 18, 6)
  ];
}

function labelStyles_(tabId, content) {
  const out = [];
  const visit = function (items) {
    (items || []).forEach(function (item) {
      if (item.table) {
        item.table.tableRows.forEach(function (row) { row.tableCells.forEach(function (cell) { visit(cell.content); }); });
        return;
      }
      if (!item.paragraph) return;
      const type = (item.paragraph.paragraphStyle || {}).namedStyleType;
      if (type === 'HEADING_1') {
        out.push({ updateParagraphStyle: {
          range: { tabId: tabId, startIndex: item.startIndex, endIndex: item.endIndex },
          paragraphStyle: { borderBottom: { color: LINE, width: pt(1), padding: pt(8), dashStyle: 'SOLID' } },
          fields: 'borderBottom'
        } });
      } else if (type !== 'HEADING_2') {
        // fillTab and fillTable mark labels as bold. Google only offers semibold through this service.
        (item.paragraph.elements || []).forEach(function (e) {
          if (!e.textRun || !(e.textRun.textStyle || {}).bold) return;
          out.push({ updateTextStyle: {
            range: { tabId: tabId, startIndex: e.startIndex, endIndex: e.endIndex },
            textStyle: { weightedFontFamily: { fontFamily: FONT, weight: 600 }, foregroundColor: LABEL_BLACK, bold: false },
            fields: 'weightedFontFamily,foregroundColor,bold'
          } });
        });
      }
    });
  };
  visit(content);
  return out;
}

// The doc's tabs as a tree, without their text.
function readTabs(docId) {
  const props = 'tabProperties(tabId,title)';
  const doc = Docs.Documents.get(docId, {
    includeTabsContent: true,
    fields: 'tabs(' + props + ',childTabs(' + props + ',childTabs(' + props + ')))'
  });
  return doc.tabs || [];
}

function findTab(tabs, id) {
  if (!id) return null;
  for (let i = 0; i < tabs.length; i++) {
    const found = tabs[i].tabProperties.tabId === id ? tabs[i] : findTab(tabs[i].childTabs || [], id);
    if (found) return found;
  }
  return null;
}

function countTabs(tabs) {
  return tabs.reduce(function (n, t) { return n + 1 + countTabs(t.childTabs || []); }, 0);
}

const tabTitle = function (t) { return String(t || 'Untitled').trim().slice(0, 50); };
const briefLink = function (docId, tabId) { return 'https://docs.google.com/document/d/' + docId + '/edit?tab=' + tabId; };

function isLiveFile(id) {
  if (!id) return false;
  try { return !DriveApp.getFileById(id).isTrashed(); } catch (e) { return false; }
}

function needDocsService() {
  if (typeof Docs === 'undefined') {
    throw new Error('The Google Docs API is not turned on in Apps Script. Open the script, click + beside Services, add Google Docs API, then deploy a new version');
  }
}

// Run this once in the Apps Script editor after adding the Google Docs API. It asks for the
// permissions, makes a small test doc with a tab inside a tab, and puts that doc in the trash.
function checkBriefSetup() {
  needDocsService();
  const doc = DocumentApp.create('Brief setup test (safe to delete)');
  const id = doc.getId();
  doc.saveAndClose();
  try {
    const parent = addTabs(id, [{ title: 'Project' }], '', 1)[0];
    const child = addTabs(id, [{ title: 'Notes' }], parent, 0)[0];
    let open = DocumentApp.openById(id);
    fillTab(open.getTab(child).asDocumentTab().getBody(), [{ heading: 'Notes' }, { table: [['Date', 'Note or decision', 'Added by'], ['', '', '']] }]);
    open.saveAndClose();
    styleTabs_(id, [child]);
    open = DocumentApp.openById(id);
    addNoteRow(open.getTab(child).asDocumentTab().getBody(), ['Today', 'It works', 'Dashboard']);
    open.saveAndClose();
    const saved = DocumentApp.openById(id).getTab(child).asDocumentTab().getBody().getText();
    if (saved.indexOf('It works') < 0) throw new Error('The test note was not saved');
    console.log('All set. Now deploy a new version.');
  } finally {
    DriveApp.getFileById(id).setTrashed(true);
  }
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
