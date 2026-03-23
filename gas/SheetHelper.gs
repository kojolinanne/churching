/**
 * Google Sheets 通用操作工具函數
 * 提供所有 Service 層需要的底層資料存取方法
 */

/**
 * 取得指定名稱的工作表
 * @param {string} sheetName - 工作表名稱
 * @returns {GoogleAppsScript.Spreadsheet.Sheet}
 */
function getSheet(sheetName) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error('找不到工作表：' + sheetName);
  }
  return sheet;
}

/**
 * 產生 UUID
 * @returns {string}
 */
function generateId() {
  return Utilities.getUuid();
}

/**
 * 取得當前 ISO 時間字串
 * @returns {string}
 */
function nowISO() {
  return new Date().toISOString();
}

/**
 * 根據 ID 找到列號（1-based，含標題列）
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {string} id
 * @returns {number} 列號，找不到則回傳 -1
 */
function findRowById(sheet, id) {
  const data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) { // 跳過標題列
    if (String(data[i][0]) === String(id)) {
      return i + 1; // 轉為 1-based 列號
    }
  }
  return -1;
}

/**
 * 將一列資料轉為物件
 * @param {Array} headers - 標題陣列
 * @param {Array} row - 資料陣列
 * @returns {Object}
 */
function rowToObject(headers, row) {
  var obj = {};
  for (var i = 0; i < headers.length; i++) {
    var val = i < row.length ? row[i] : '';
    // 處理 JSON 字串欄位（如 roles, summaryJson）
    if ((headers[i] === 'roles' || headers[i] === 'summaryJson') && typeof val === 'string' && (val.startsWith('[') || val.startsWith('{'))) {
      try {
        obj[headers[i]] = JSON.parse(val);
      } catch (e) {
        obj[headers[i]] = val;
      }
    } else if (headers[i] === 'wantsNewRequestNotification' || headers[i] === 'wantsPurchaseCompleteNotification') {
      obj[headers[i]] = val === true || val === 'TRUE' || val === 'true';
    } else if (headers[i] === 'amount' || headers[i] === 'purchaseAmount') {
      obj[headers[i]] = val === '' ? null : Number(val);
    } else {
      obj[headers[i]] = val === '' ? null : val;
    }
  }
  return obj;
}

/**
 * 取得工作表的所有資料列（不含標題列），轉為物件陣列
 * @param {string} sheetName - 工作表名稱
 * @param {Array} headers - 標題定義陣列
 * @returns {Array<Object>}
 */
function getAllRows(sheetName, headers) {
  var sheet = getSheet(sheetName);
  var data = sheet.getDataRange().getValues();
  var results = [];
  for (var i = 1; i < data.length; i++) { // 跳過標題列
    if (data[i][0]) { // 確保有 ID
      results.push(rowToObject(headers, data[i]));
    }
  }
  return results;
}

/**
 * 新增一列資料
 * @param {string} sheetName - 工作表名稱
 * @param {Array} headers - 標題定義陣列
 * @param {Object} dataObj - 資料物件
 * @returns {Object} 新增的資料物件
 */
function appendRow_(sheetName, headers, dataObj) {
  var sheet = getSheet(sheetName);
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var row = [];
    for (var i = 0; i < headers.length; i++) {
      var key = headers[i];
      var val = dataObj[key];
      // 將陣列/物件轉為 JSON 字串
      if (Array.isArray(val) || (val && typeof val === 'object')) {
        row.push(JSON.stringify(val));
      } else if (typeof val === 'boolean') {
        row.push(val ? 'TRUE' : 'FALSE');
      } else {
        row.push(val !== undefined && val !== null ? val : '');
      }
    }
    sheet.appendRow(row);
    return dataObj;
  } finally {
    lock.releaseLock();
  }
}

/**
 * 更新指定列的資料
 * @param {string} sheetName - 工作表名稱
 * @param {Array} headers - 標題定義陣列
 * @param {number} rowIndex - 列號（1-based）
 * @param {Object} updates - 要更新的欄位
 */
function updateRow_(sheetName, headers, rowIndex, updates) {
  var sheet = getSheet(sheetName);
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    for (var key in updates) {
      var colIndex = headers.indexOf(key);
      if (colIndex === -1) continue;
      var val = updates[key];
      if (Array.isArray(val) || (val && typeof val === 'object')) {
        val = JSON.stringify(val);
      } else if (typeof val === 'boolean') {
        val = val ? 'TRUE' : 'FALSE';
      } else if (val === null || val === undefined) {
        val = '';
      }
      sheet.getRange(rowIndex, colIndex + 1).setValue(val);
    }
  } finally {
    lock.releaseLock();
  }
}

/**
 * 刪除指定列
 * @param {string} sheetName - 工作表名稱
 * @param {number} rowIndex - 列號（1-based）
 */
function deleteRow_(sheetName, rowIndex) {
  var sheet = getSheet(sheetName);
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet.deleteRow(rowIndex);
  } finally {
    lock.releaseLock();
  }
}

/**
 * 根據特定欄位值查找所有匹配的列
 * @param {string} sheetName - 工作表名稱
 * @param {Array} headers - 標題定義陣列
 * @param {string} fieldName - 欄位名稱
 * @param {*} fieldValue - 欄位值
 * @returns {Array<Object>} 匹配的資料物件陣列
 */
function findRowsByField(sheetName, headers, fieldName, fieldValue) {
  var sheet = getSheet(sheetName);
  var data = sheet.getDataRange().getValues();
  var colIndex = headers.indexOf(fieldName);
  if (colIndex === -1) return [];

  var results = [];
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][colIndex]) === String(fieldValue)) {
      results.push(rowToObject(headers, data[i]));
    }
  }
  return results;
}

/**
 * 刪除特定欄位值匹配的所有列
 * @param {string} sheetName - 工作表名稱
 * @param {Array} headers - 標題定義陣列
 * @param {string} fieldName - 欄位名稱
 * @param {*} fieldValue - 欄位值
 * @returns {number} 刪除的列數
 */
function deleteRowsByField(sheetName, headers, fieldName, fieldValue) {
  var sheet = getSheet(sheetName);
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var data = sheet.getDataRange().getValues();
    var colIndex = headers.indexOf(fieldName);
    if (colIndex === -1) return 0;

    var deleted = 0;
    // 從最後一列開始刪除，避免索引偏移
    for (var i = data.length - 1; i >= 1; i--) {
      if (String(data[i][colIndex]) === String(fieldValue)) {
        sheet.deleteRow(i + 1);
        deleted++;
      }
    }
    return deleted;
  } finally {
    lock.releaseLock();
  }
}

/**
 * 初始化工作表（建立標題列，若尚未存在）
 */
function initializeSheets() {
  var ss;
  if (SPREADSHEET_ID) {
    ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  } else {
    ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      ss = SpreadsheetApp.create('教會管理系統資料庫');
      Logger.log('已建立新的 Spreadsheet，ID: ' + ss.getId());
      Logger.log('請將此 ID 設定到 Script Properties 的 SPREADSHEET_ID');
    }
  }

  var sheetsConfig = [
    { name: SHEET_NAMES.USERS, headers: USER_HEADERS },
    { name: SHEET_NAMES.REQUIREMENTS, headers: REQ_HEADERS },
    { name: SHEET_NAMES.COMMENTS, headers: COMMENT_HEADERS },
    { name: SHEET_NAMES.TITHE_TASKS, headers: TITHE_HEADERS },
    { name: SHEET_NAMES.DEDICATIONS, headers: DED_HEADERS }
  ];

  sheetsConfig.forEach(function(config) {
    var sheet = ss.getSheetByName(config.name);
    if (!sheet) {
      sheet = ss.insertSheet(config.name);
      sheet.getRange(1, 1, 1, config.headers.length).setValues([config.headers]);
      sheet.getRange(1, 1, 1, config.headers.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
      Logger.log('已建立工作表：' + config.name);
    }
  });

  Logger.log('所有工作表初始化完成');
}
