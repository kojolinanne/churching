/**
 * 奉獻任務管理服務
 * 對應原始 API：GET/POST /api/tithe-tasks, completeTithingTask
 */

/**
 * 取得所有奉獻任務
 * 對應：GET /api/tithe-tasks
 * @returns {Object}
 */
function getTitheTasks() {
  try {
    requireRole([ROLES.FINANCE_STAFF, ROLES.TREASURER, ROLES.ADMIN]);
    var tasks = getAllRows(SHEET_NAMES.TITHE_TASKS, TITHE_HEADERS);

    // 處理 summaryJson 欄位
    for (var i = 0; i < tasks.length; i++) {
      if (tasks[i].summaryJson && typeof tasks[i].summaryJson === 'string') {
        try {
          tasks[i].summary = JSON.parse(tasks[i].summaryJson);
        } catch (e) {
          tasks[i].summary = null;
        }
      }
    }

    // 依計算時間降序排列
    tasks.sort(function(a, b) {
      return (b.calculationTimestamp || '').localeCompare(a.calculationTimestamp || '');
    });

    return { success: true, data: tasks };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 建立新的奉獻任務
 * 對應：POST /api/tithe-tasks
 * @param {Object} data - { financeStaffUid: string }
 * @returns {Object}
 */
function createTitheTask(data) {
  try {
    var profile = requireRole([ROLES.FINANCE_STAFF, ROLES.TREASURER, ROLES.ADMIN]);

    if (!data.financeStaffUid) {
      throw new Error('請選擇財務人員');
    }

    // 取得財務人員資料
    var users = getAllRows(SHEET_NAMES.USERS, USER_HEADERS);
    var financeStaff = null;
    for (var i = 0; i < users.length; i++) {
      if (users[i].id === data.financeStaffUid) {
        financeStaff = users[i];
        break;
      }
    }
    if (!financeStaff) {
      throw new Error('找不到指定的財務人員');
    }

    // 驗證目標使用者有財務角色
    var staffRoles = financeStaff.roles;
    if (typeof staffRoles === 'string') {
      try { staffRoles = JSON.parse(staffRoles); } catch (e) { staffRoles = []; }
    }
    if (!Array.isArray(staffRoles)) staffRoles = [];
    var hasRole = staffRoles.indexOf(ROLES.FINANCE_STAFF) !== -1 || staffRoles.indexOf(ROLES.TREASURER) !== -1;
    if (!hasRole) {
      throw new Error('指定的使用者不具備財務角色');
    }

    var now = nowISO();
    var newTask = {
      id: generateId(),
      taskName: '奉獻計算 ' + now.split('T')[0],
      treasurerUid: profile.id,
      treasurerName: profile.displayName,
      financeStaffUid: data.financeStaffUid,
      financeStaffName: financeStaff.displayName,
      status: 'in-progress',
      calculationTimestamp: now,
      summaryJson: '',
      completedAt: ''
    };

    appendRow_(SHEET_NAMES.TITHE_TASKS, TITHE_HEADERS, newTask);
    return { success: true, data: newTask };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 完成奉獻任務（計算匯總）
 * 對應：completeTithingTask callable function
 * @param {string} taskId - 任務 ID
 * @returns {Object}
 */
function completeTitheTask(taskId) {
  try {
    var profile = requireRole([ROLES.FINANCE_STAFF, ROLES.TREASURER, ROLES.ADMIN]);

    if (!taskId) {
      throw new Error('請提供任務 ID');
    }

    var sheet = getSheet(SHEET_NAMES.TITHE_TASKS);
    var rowIndex = findRowById(sheet, taskId);
    if (rowIndex === -1) {
      throw new Error('找不到此奉獻任務');
    }

    // 讀取目前任務資料
    var taskRow = sheet.getRange(rowIndex, 1, 1, TITHE_HEADERS.length).getValues()[0];
    var task = rowToObject(TITHE_HEADERS, taskRow);

    if (task.status === 'completed') {
      throw new Error('此任務已完成');
    }

    // 驗證使用者是此任務的相關人員
    if (task.treasurerUid !== profile.id && task.financeStaffUid !== profile.id) {
      var roles = profile.roles || [];
      if (roles.indexOf(ROLES.ADMIN) === -1) {
        throw new Error('您不是此任務的指定人員');
      }
    }

    // 取得所有奉獻記錄
    var dedications = findRowsByField(SHEET_NAMES.DEDICATIONS, DED_HEADERS, 'taskId', taskId);

    // 計算匯總
    var totalAmount = 0;
    var byCategory = {};

    for (var i = 0; i < dedications.length; i++) {
      var ded = dedications[i];
      var amount = Number(ded.amount) || 0;
      totalAmount += amount;

      var cat = ded.dedicationCategory || '未分類';
      if (!byCategory[cat]) byCategory[cat] = 0;
      byCategory[cat] += amount;
    }

    var summary = {
      totalAmount: totalAmount,
      byCategory: byCategory
    };

    // 更新任務狀態
    updateRow_(SHEET_NAMES.TITHE_TASKS, TITHE_HEADERS, rowIndex, {
      status: 'completed',
      summaryJson: JSON.stringify(summary),
      completedAt: nowISO()
    });

    return { success: true, data: { summary: summary } };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 取得單一奉獻任務詳情
 * @param {string} taskId - 任務 ID
 * @returns {Object}
 */
function getTitheTask(taskId) {
  try {
    requireRole([ROLES.FINANCE_STAFF, ROLES.TREASURER, ROLES.ADMIN]);

    var sheet = getSheet(SHEET_NAMES.TITHE_TASKS);
    var rowIndex = findRowById(sheet, taskId);
    if (rowIndex === -1) {
      throw new Error('找不到此奉獻任務');
    }

    var taskRow = sheet.getRange(rowIndex, 1, 1, TITHE_HEADERS.length).getValues()[0];
    var task = rowToObject(TITHE_HEADERS, taskRow);

    // 處理 summary
    if (task.summaryJson && typeof task.summaryJson === 'string') {
      try {
        task.summary = JSON.parse(task.summaryJson);
      } catch (e) {
        task.summary = null;
      }
    }

    return { success: true, data: task };
  } catch (e) {
    return { success: false, error: e.message };
  }
}
