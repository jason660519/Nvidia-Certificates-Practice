/**
 * 在綁定本試算表的 Apps Script 新增此檔，執行 installNcpTimestamps() 一次。
 * 保留既有 onEdit；本檔使用獨立的安裝型編輯觸發器與五分鐘巡檢。
 * API 更新的時間是偵測時間；兩次巡檢間改回原值的變更無法追溯。
 */
var NCP_TIMESTAMPS = {
  spreadsheetId: '1wtnR922bomaiQIeGPN6tEbSP7a3317OtrJDfFIqS0ws',
  zone: 'Australia/Sydney',
  snapshot: '_NCP_Timestamps',
  marker: 'ncp:timestamps:initialized:v1',
  headings: ['Key', 'Hash', 'ReviewHash', 'CreatedAt', 'UpdatedAt'],
};

function installNcpTimestamps() {
  var ss = SpreadsheetApp.openById(NCP_TIMESTAMPS.spreadsheetId);
  ss.setSpreadsheetTimeZone(NCP_TIMESTAMPS.zone);
  if (typeof fillAllIds === 'function') fillAllIds();
  if (typeof fillNcpQuestionIds === 'function') fillNcpQuestionIds();
  ncpTimestampScan_(!PropertiesService.getDocumentProperties().getProperty(NCP_TIMESTAMPS.marker));
  var existing = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  if (existing.indexOf('ncpTimestampOnEdit') < 0) {
    ScriptApp.newTrigger('ncpTimestampOnEdit').forSpreadsheet(ss).onEdit().create();
  }
  if (existing.indexOf('syncNcpTimestamps') < 0) {
    ScriptApp.newTrigger('syncNcpTimestamps').timeBased().everyMinutes(5).create();
  }
  console.log('時間欄位已啟用：人工編輯即時處理，API 寫入每五分鐘檢查。');
}

function ncpTimestampOnEdit(e) {
  if (!e || !e.range || e.source.getId() !== NCP_TIMESTAMPS.spreadsheetId) return;
  if (!ncpTimestampSchema_(e.range.getSheet())) return;
  if (typeof fillAllIds === 'function') fillAllIds();
  if (typeof fillNcpQuestionIds === 'function') fillNcpQuestionIds();
  ncpTimestampScan_(false, e.range);
}

function migrateNcpTimestampBaseline() {
  ncpTimestampScan_(true, null, true);
}

function syncNcpTimestamps() {
  if (!PropertiesService.getDocumentProperties().getProperty(NCP_TIMESTAMPS.marker)) {
    throw new Error('請先執行 installNcpTimestamps，避免將既有資料誤認為新建。');
  }
  if (typeof fillAllIds === 'function') fillAllIds();
  if (typeof fillNcpQuestionIds === 'function') fillNcpQuestionIds();
  ncpTimestampScan_(false);
}

function ncpTimestampSchema_(sheet) {
  if (sheet.getName() === NCP_TIMESTAMPS.snapshot || /^Glossary(?:_|$)/.test(sheet.getName()) || !sheet.getLastColumn()) return null;
  var head = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (h) {
    return String(h).trim();
  });
  var find = function (re) { return head.findIndex(function (h) { return re.test(h); }); };
  var question = find(/^題目內容|^Question Text/i);
  var term = find(/^abbv\/?teacher$|^term$/i);
  var id = find(/^id$/i);
  var config = sheet.getName() === 'Subjects' || sheet.getName() === 'QuestionBanks';
  if (config) id = find(sheet.getName() === 'Subjects' ? /^SubjectID$/ : /^SheetName$/);
  if (id < 0 && question >= 0) id = find(/^題目編號|^Question No\.?$/i);
  if (id < 0 || (question < 0 && term < 0 && !config)) return null;
  return { head: head, id: id, legacyId: find(/^題目編號|^Question No\.?$/i), content: config ? id : question >= 0 ? question : term,
    keyPrefix: config ? 'config:' + sheet.getName() + ':' : question >= 0 ? 'question:' : 'term:',
    created: find(/^CreatedAt$/i), updated: find(/^UpdatedAt$/i),
    status: find(/^(Status|審核狀態|狀態)$/i), question: question >= 0 };
}

function ncpTimestampColumns_(sheet, schema) {
  ['created', 'updated'].forEach(function (key) {
    if (schema[key] >= 0) return;
    var col = sheet.getLastColumn() + 1;
    if (col > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), 1);
    var label = key === 'created' ? 'CreatedAt' : 'UpdatedAt';
    sheet.getRange(1, col).setValue(label).setNote(key === 'created'
      ? '建立時間（Australia/Sydney）。既有資料未知的建立時間留白。'
      : '更新時間（Australia/Sydney）。API 寫入為系統偵測到變更的時間。');
    sheet.setColumnWidth(col, 190);
    schema[key] = col - 1;
    schema.head.push(label);
  });
  [schema.created, schema.updated].forEach(function (col) {
    sheet.getRange(2, col + 1, sheet.getMaxRows() - 1, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
  });
  return schema;
}

function ncpTimestampValue_(value) {
  return value instanceof Date ? value.toISOString() : (value === null ? '' : String(value));
}

function ncpTimestampHash_(row, schema, reviewOnly) {
  var pairs = [];
  schema.head.forEach(function (name, i) {
    if (!name || i === schema.created || i === schema.updated || i === schema.id) return;
    if (reviewOnly && !(/題目內容|Question Text|選項|Option|正確答案|Correct Answer|解答|Explanation|補充說明|meaning|key\s*word|^term$|^abbv/i.test(name))) return;
    var value = ncpTimestampValue_(row[i] === undefined ? '' : row[i]);
    if (value !== '') pairs.push([name, value]);
  });
  pairs.sort(function (a, b) { return a[0].localeCompare(b[0]); });
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
    JSON.stringify(pairs), Utilities.Charset.UTF_8));
}

function ncpTimestampDecision_(row, schema, previous, baseline, now) {
  var hash = ncpTimestampHash_(row, schema, false);
  var reviewHash = ncpTimestampHash_(row, schema, true);
  var changed = !!previous && previous[1] !== hash;
  var created = previous ? previous[3] : (baseline ? row[schema.created] || '' : now);
  var updated = previous ? previous[4] : (baseline ? row[schema.updated] || '' : now);
  var downgrade = changed && previous[2] !== reviewHash && schema.status >= 0 &&
    /^(已核對|verified|approved)$/i.test(String(row[schema.status]).trim());
  if (downgrade) {
    row[schema.status] = '待核對';
    hash = ncpTimestampHash_(row, schema, false);
  }
  if (changed) updated = now;
  return { hash: hash, reviewHash: reviewHash, created: created, updated: updated, downgrade: downgrade };
}

function ncpTimestampScan_(baseline, editedRange, rebase) {
  var lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    var ss = SpreadsheetApp.openById(NCP_TIMESTAMPS.spreadsheetId);
    var props = PropertiesService.getDocumentProperties();
    if (!baseline && !props.getProperty(NCP_TIMESTAMPS.marker)) {
      throw new Error('時間快照尚未初始化，請執行 installNcpTimestamps。');
    }
    var snapshot = ss.getSheetByName(NCP_TIMESTAMPS.snapshot);
    if (!snapshot) {
      if (!baseline) throw new Error('時間快照遺失；請先還原 _NCP_Timestamps，不可重新推測建立時間。');
      snapshot = ss.insertSheet(NCP_TIMESTAMPS.snapshot);
      snapshot.getRange(1, 1, 1, 5).setValues([NCP_TIMESTAMPS.headings]);
      snapshot.hideSheet();
    }
    var records = snapshot.getLastRow() > 1 ? snapshot.getRange(2, 1, snapshot.getLastRow() - 1, 5).getValues() : [];
    var byKey = Object.create(null);
    records.forEach(function (r, i) {
      if (byKey[r[0]] !== undefined) throw new Error('時間快照含重複 ID：' + r[0]);
      byKey[r[0]] = i;
    });
    var dirty = false, touched = 0, now = new Date();
    var sheets = editedRange ? [editedRange.getSheet()] : ss.getSheets();
    sheets.forEach(function (sheet) {
      var schema = ncpTimestampSchema_(sheet);
      if (!schema) return;
      if (schema.created < 0 || schema.updated < 0) schema = ncpTimestampColumns_(sheet, schema);
      var lastRow = sheet.getLastRow();
      if (lastRow < 2) return;
      var rows = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getValues();
      var ids = Object.create(null);
      rows.forEach(function (row) {
        var id = String(row[schema.id] || '').trim();
        if (!id || !String(row[schema.content] || '').trim()) return;
        if (ids[id]) throw new Error(sheet.getName() + ' ID 重複：' + id + '；未更新本分頁時間。');
        ids[id] = true;
      });
      rows.forEach(function (row, i) {
        var rowNo = i + 2;
        if (editedRange && (rowNo < editedRange.getRow() || rowNo > editedRange.getLastRow())) return;
        var id = String(row[schema.id] || '').trim();
        if (!id || !String(row[schema.content] || '').trim()) return;
        var key = schema.keyPrefix + id;
        var index = byKey[key];
        if (index === undefined) index = byKey[sheet.getSheetId() + ':' + id];
        if (index === undefined && schema.legacyId >= 0) index = byKey[sheet.getSheetId() + ':' + row[schema.legacyId]];
        if (index === undefined && !schema.question) index = byKey['4532875:' + id];
        if (!rebase && index !== undefined && records[index][0] !== key) throw new Error('請先執行 migrateNcpTimestampBaseline 遷移時間基準。');
        var previous = rebase || index === undefined ? null : records[index];
        var next = ncpTimestampDecision_(row, schema, previous, baseline, now);
        var newRecord = [key, next.hash, next.reviewHash, next.created, next.updated];
        if (!previous || JSON.stringify(previous) !== JSON.stringify(newRecord)) {
          if (index === undefined) { byKey[key] = records.length; records.push(newRecord); }
          else records[index] = newRecord;
          dirty = true;
        }
        if (ncpTimestampValue_(row[schema.created]) !== ncpTimestampValue_(next.created)) {
          sheet.getRange(rowNo, schema.created + 1).setValue(next.created);
          touched++;
        }
        if (ncpTimestampValue_(row[schema.updated]) !== ncpTimestampValue_(next.updated)) {
          sheet.getRange(rowNo, schema.updated + 1).setValue(next.updated);
          touched++;
        }
        if (next.downgrade) sheet.getRange(rowNo, schema.status + 1).setValue('待核對');
      });
    });
    if (dirty) {
      if (records.length + 1 > snapshot.getMaxRows()) snapshot.insertRowsAfter(snapshot.getMaxRows(), records.length + 1 - snapshot.getMaxRows());
      snapshot.getRange(2, 1, records.length, 5).setValues(records);
    }
    SpreadsheetApp.flush();
    props.setProperty(NCP_TIMESTAMPS.marker, 'true');
    console.log('時間檢查完成：' + records.length + ' 筆 ID；更新 ' + touched + ' 個時間欄位。');
  } finally {
    lock.releaseLock();
  }
}
