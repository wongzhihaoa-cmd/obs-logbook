// Deploy this file as a Google Apps Script Web App bound to the Sheet that
// should store logbook responses. Extensions -> Apps Script in the Sheet,
// paste this in as Code.gs, set SHARED_SECRET below, then Deploy -> New
// deployment -> Web app (Execute as: Me, Who has access: Anyone).
//
// The deployed /exec URL and the SHARED_SECRET value below both need to be
// set in Netlify as SHEETS_WEBAPP_URL and SHEETS_SHARED_SECRET.

const SHEET_NAME = 'Responses';
const SHARED_SECRET = 'REPLACE_WITH_A_LONG_RANDOM_STRING';
const HEADERS = ['sessionId', 'pseudonym', 'persona', 'emotions', 'complete', 'updatedAt'];

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
  }
  return sheet;
}

function checkAuth_(secret) {
  if (!SHARED_SECRET || secret !== SHARED_SECRET) {
    throw new Error('Unauthorized');
  }
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function saveRow_(payload) {
  const sheet = getSheet_();
  const data = sheet.getDataRange().getValues();
  const row = [
    payload.sessionId,
    payload.pseudonym,
    payload.persona,
    JSON.stringify(payload.emotions || []),
    payload.complete,
    payload.updatedAt
  ];

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === payload.sessionId) {
      sheet.getRange(i + 1, 1, 1, row.length).setValues([row]);
      return { ok: true };
    }
  }

  sheet.appendRow(row);
  return { ok: true };
}

function listRows_() {
  const sheet = getSheet_();
  const data = sheet.getDataRange().getValues();
  const items = [];

  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    if (!r[0]) continue;
    let emotions = [];
    try {
      emotions = JSON.parse(r[3] || '[]');
    } catch (e) {
      emotions = [];
    }
    items.push({
      pseudonym: r[1],
      persona: r[2],
      emotions: emotions,
      complete: r[4],
      updatedAt: r[5]
    });
  }

  return { items: items };
}

function resetAll_() {
  const sheet = getSheet_();
  const lastRow = sheet.getLastRow();
  const deleted = lastRow > 1 ? lastRow - 1 : 0;
  if (deleted > 0) {
    sheet.deleteRows(2, deleted);
  }
  return { ok: true, deleted: deleted };
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonOut_({ error: 'Invalid JSON' });
  }

  try {
    checkAuth_(body.secret);
  } catch (err) {
    return jsonOut_({ error: 'Unauthorized' });
  }

  try {
    if (body.action === 'save') {
      return jsonOut_(withLock_(function () { return saveRow_(body.payload || {}); }));
    }
    if (body.action === 'reset') {
      return jsonOut_(withLock_(resetAll_));
    }
    return jsonOut_({ error: 'Unknown action' });
  } catch (err) {
    return jsonOut_({ error: 'Server error: ' + err.message });
  }
}

function doGet(e) {
  const params = e.parameter || {};

  try {
    checkAuth_(params.secret);
  } catch (err) {
    return jsonOut_({ error: 'Unauthorized' });
  }

  try {
    if (params.action === 'list') {
      return jsonOut_(listRows_());
    }
    return jsonOut_({ error: 'Unknown action' });
  } catch (err) {
    return jsonOut_({ error: 'Server error: ' + err.message });
  }
}
