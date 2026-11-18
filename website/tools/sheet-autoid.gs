/**
 * Google Sheet 詞彙 ID 自動補號（Apps Script）
 *
 * 安裝：在 Sheet 選「擴充功能 › Apps Script」，新增一個檔案貼上本檔內容，
 *       並在既有的 onOpen() 最後加一行 addAutoIdMenu(ui);（沒有 onOpen 的話就新建一個呼叫它）。
 *       若專案裡已有別的 onEdit，請把本檔 onEdit 的內容併進去，不要留兩個。
 *
 * 行為：
 *  - 在 Terminology / Glossary 輸入新詞（或 Terminology 填好 CT1）時，ID 欄空白就自動填入下一個號碼。
 *    Terminology：<單元>-T###（如 ARI-T249）；Glossary：X-###（如 X-121）。
 *  - 填入的是固定文字，不是公式，排序、插列都不會變。
 *  - 已發出的最大號碼記在文件屬性中，刪掉整列後號碼也不會被重用。
 *  - 選單「詞彙工具 › 補齊空白 ID」可一次補完（大量貼上時用）。
 */

var CT1_TRACK = {
  'NCP-ARI(AI Rack and Interconnect)': 'ARI',
  'NCP-AII(AI Infrastructure)': 'AII',
  'NCP-GENL(Generative AI LLMs)': 'GENL',
};

var SHEETS = {
  Terminology: { term: /^\s*abbv/i, ct1: /^\s*ct1\s*$/i },
};

// 同一個 Apps Script 專案的所有 .gs 檔共用一個命名空間，只能有一個 onOpen；
// 所以這裡不定義 onOpen，請在既有的 onOpen 最後加一行：addAutoIdMenu(ui);
function addAutoIdMenu(ui) {
  (ui || SpreadsheetApp.getUi()).createMenu('詞彙工具').addItem('補齊空白 ID', 'fillAllIds').addToUi();
}

function onEdit(e) {
  var sheet = e.range.getSheet();
  var conf = SHEETS[sheet.getName()];
  if (!conf) return;
  var cols = columns_(sheet, conf);
  if (cols.id < 0 || cols.term < 0) return;
  var c0 = e.range.getColumn(), c1 = e.range.getLastColumn();
  var touched = [cols.term, cols.ct1, cols.kind, cols.track].some(function (c) { return c >= 0 && c + 1 >= c0 && c + 1 <= c1; });
  if (!touched) return;
  fill_(sheet, conf, cols, Math.max(2, e.range.getRow()), e.range.getLastRow());
}

function fillAllIds() {
  var ss = SpreadsheetApp.getActive();
  var n = 0;
  Object.keys(SHEETS).forEach(function (name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) return;
    var cols = columns_(sheet, SHEETS[name]);
    if (cols.id < 0 || cols.term < 0) return;
    n += fill_(sheet, SHEETS[name], cols, 2, sheet.getLastRow());
  });
  ss.toast(n ? '已補上 ' + n + ' 個 ID' : '沒有空白 ID');
}

function columns_(sheet, conf) {
  var head = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var find = function (re) {
    for (var i = 0; i < head.length; i++) if (re && re.test(String(head[i]))) return i;
    return -1;
  };
  return { id: find(/^\s*id\s*$/i), term: find(conf.term), ct1: find(conf.ct1),
    kind: find(/^Kind$/i), track: find(/^Track$/i), status: find(/^Status$/i) };
}

function prefixFor_(sheetName, row, cols) {
  var kind = cols.kind >= 0 ? String(row[cols.kind] || '').trim() : 'exam';
  if (kind === 'extra') return 'X-';
  if (kind === 'extension') return 'E-';
  if (kind !== 'exam') return null;
  var track = cols.track >= 0 ? String(row[cols.track] || '').trim() : CT1_TRACK[String(row[cols.ct1] || '').trim()];
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(track || '')) return null;
  return track ? track + '-T' : null;
}

function fillNcpQuestionIds() {
  var ss = SpreadsheetApp.getActive();
  var config = ss.getSheetByName('QuestionBanks');
  if (!config || config.getLastRow() < 2) return;
  var data = config.getDataRange().getValues(), head = data.shift();
  var sheetCol = head.indexOf('SheetName'), enabledCol = head.indexOf('Enabled');
  var lock = LockService.getDocumentLock();
  lock.waitLock(10000);
  try {
    data.forEach(function (entry) {
      if (!/^(true|1|yes|啟用)$/i.test(String(entry[enabledCol]))) return;
      var sheet = ss.getSheetByName(String(entry[sheetCol]));
      if (!sheet || sheet.getLastRow() < 2) return;
      var rows = sheet.getDataRange().getValues(), headers = rows.shift();
      var id = headers.indexOf('ID'), status = headers.indexOf('Status');
      var question = headers.findIndex(function (h) { return /^題目內容|^Question Text/i.test(String(h)); });
      if (id < 0 || question < 0) return;
      rows.forEach(function (row, i) {
        if (!String(row[question] || '').trim()) return;
        if (!String(row[id] || '').trim()) sheet.getRange(i + 2, id + 1).setValue('Q-' + Utilities.getUuid());
        if (status >= 0 && !String(row[status] || '').trim()) sheet.getRange(i + 2, status + 1).setValue('待核對');
      });
    });
  } finally {
    lock.releaseLock();
  }
}

// 回傳補上的數量
function fill_(sheet, conf, cols, r0, r1) {
  if (r1 < r0) return 0;
  var lock = LockService.getDocumentLock();
  lock.waitLock(10000);
  try {
    var props = PropertiesService.getDocumentProperties();
    var all = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), sheet.getLastColumn()).getValues();
    var high = {};
    all.forEach(function (row) {
      var m = String(row[cols.id] || '').match(/^(.*?)(\d+)$/);
      if (m) high[m[1]] = Math.max(high[m[1]] || 0, Number(m[2]));
    });
    var n = 0;
    for (var r = r0; r <= r1; r++) {
      var row = all[r - 2];
      if (!row || String(row[cols.id] || '').trim() || !String(row[cols.term] || '').trim()) continue;
      var prefix = prefixFor_(sheet.getName(), row, cols);
      if (!prefix) continue; // Terminology 還沒填 CT1，等填好再補
      var key = 'max:' + prefix;
      var next = Math.max(high[prefix] || 0, Number(props.getProperty(key) || 0)) + 1;
      var id = prefix + ('00' + next).slice(-Math.max(3, String(next).length));
      sheet.getRange(r, cols.id + 1).setValue(id);
      if (cols.status >= 0 && !String(row[cols.status] || '').trim()) sheet.getRange(r, cols.status + 1).setValue('待核對');
      high[prefix] = next;
      props.setProperty(key, String(next));
      n++;
    }
    return n;
  } finally {
    lock.releaseLock();
  }
}
