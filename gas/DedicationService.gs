/**
 * 奉獻記錄管理服務
 * 處理奉獻任務中的個別奉獻記錄 CRUD
 */

/**
 * 新增奉獻記錄
 * @param {string} taskId - 奉獻任務 ID
 * @param {Object} data - 奉獻記錄資料
 * @returns {Object}
 */
function addDedication(taskId, data) {
  try {
    var profile = requireRole([ROLES.FINANCE_STAFF, ROLES.TREASURER, ROLES.ADMIN]);

    // 驗證任務存在且進行中
    var taskSheet = getSheet(SHEET_NAMES.TITHE_TASKS);
    var taskRow = findRowById(taskSheet, taskId);
    if (taskRow === -1) {
      throw new Error('找不到此奉獻任務');
    }
    var taskData = taskSheet.getRange(taskRow, 1, 1, TITHE_HEADERS.length).getValues()[0];
    var task = rowToObject(TITHE_HEADERS, taskData);

    if (task.status === 'completed') {
      throw new Error('此任務已完成，無法新增記錄');
    }

    // 驗證使用者是任務相關人員
    if (task.treasurerUid !== profile.id && task.financeStaffUid !== profile.id) {
      var roles = profile.roles || [];
      if (roles.indexOf(ROLES.ADMIN) === -1) {
        throw new Error('您不是此任務的指定人員');
      }
    }

    // 驗證必填欄位
    if (!data.dedicatorId || data.dedicatorId.trim().length === 0) {
      throw new Error('奉獻者代號為必填');
    }
    if (!data.amount || Number(data.amount) <= 0) {
      throw new Error('奉獻金額必須大於 0');
    }
    if (!data.dedicationCategory) {
      throw new Error('奉獻科目為必填');
    }
    if (!data.method || (data.method !== 'cash' && data.method !== 'cheque')) {
      throw new Error('奉獻方式必須是 cash 或 cheque');
    }

    var newDedication = {
      id: generateId(),
      taskId: taskId,
      dedicationDate: data.dedicationDate || nowISO().split('T')[0],
      dedicatorId: data.dedicatorId.trim(),
      dedicationCategory: data.dedicationCategory,
      amount: Number(data.amount),
      method: data.method,
      createdAt: nowISO()
    };

    appendRow_(SHEET_NAMES.DEDICATIONS, DED_HEADERS, newDedication);
    return { success: true, data: newDedication };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 取得指定任務的所有奉獻記錄
 * @param {string} taskId - 奉獻任務 ID
 * @returns {Object}
 */
function getDedications(taskId) {
  try {
    requireRole([ROLES.FINANCE_STAFF, ROLES.TREASURER, ROLES.ADMIN]);

    var dedications = findRowsByField(SHEET_NAMES.DEDICATIONS, DED_HEADERS, 'taskId', taskId);

    // 依建立時間降序排列
    dedications.sort(function(a, b) {
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

    return { success: true, data: dedications };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 刪除奉獻記錄
 * @param {string} taskId - 奉獻任務 ID
 * @param {string} dedicationId - 奉獻記錄 ID
 * @returns {Object}
 */
function deleteDedication(taskId, dedicationId) {
  try {
    var profile = requireRole([ROLES.FINANCE_STAFF, ROLES.TREASURER, ROLES.ADMIN]);

    // 驗證任務存在且進行中
    var taskSheet = getSheet(SHEET_NAMES.TITHE_TASKS);
    var taskRow = findRowById(taskSheet, taskId);
    if (taskRow === -1) {
      throw new Error('找不到此奉獻任務');
    }
    var taskData = taskSheet.getRange(taskRow, 1, 1, TITHE_HEADERS.length).getValues()[0];
    var task = rowToObject(TITHE_HEADERS, taskData);

    if (task.status === 'completed') {
      throw new Error('此任務已完成，無法刪除記錄');
    }

    var sheet = getSheet(SHEET_NAMES.DEDICATIONS);
    var rowIndex = findRowById(sheet, dedicationId);
    if (rowIndex === -1) {
      throw new Error('找不到此奉獻記錄');
    }

    // 驗證記錄屬於指定任務
    var dedRow = sheet.getRange(rowIndex, 1, 1, DED_HEADERS.length).getValues()[0];
    var ded = rowToObject(DED_HEADERS, dedRow);
    if (ded.taskId !== taskId) {
      throw new Error('此記錄不屬於指定的奉獻任務');
    }

    deleteRow_(SHEET_NAMES.DEDICATIONS, rowIndex);
    return { success: true, message: '奉獻記錄已刪除' };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 計算奉獻的現金與支票分離統計
 * @param {string} taskId - 奉獻任務 ID
 * @returns {Object}
 */
function calculatePaymentBreakdown(taskId) {
  try {
    requireRole([ROLES.FINANCE_STAFF, ROLES.TREASURER, ROLES.ADMIN]);

    var dedications = findRowsByField(SHEET_NAMES.DEDICATIONS, DED_HEADERS, 'taskId', taskId);

    var cashTotal = 0;
    var chequeTotal = 0;
    var hasCheque = false;

    for (var i = 0; i < dedications.length; i++) {
      var amount = Number(dedications[i].amount) || 0;
      if (dedications[i].method === 'cash') {
        cashTotal += amount;
      } else if (dedications[i].method === 'cheque') {
        chequeTotal += amount;
        hasCheque = true;
      }
    }

    return {
      success: true,
      data: {
        cashTotal: cashTotal,
        chequeTotal: chequeTotal,
        hasCheque: hasCheque,
        totalAmount: cashTotal + chequeTotal
      }
    };
  } catch (e) {
    return { success: false, error: e.message };
  }
}
