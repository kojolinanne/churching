/**
 * 使用者管理服務
 * 對應原始 API：GET /api/users, GET /api/users/reimbursement-contacts, PUT /api/user/preferences, GET /api/finance-staff
 */

/**
 * 取得所有已核准使用者列表
 * 對應：GET /api/users
 * @returns {Object}
 */
function getUsers() {
  try {
    requireApproved();
    var users = getAllRows(SHEET_NAMES.USERS, USER_HEADERS);
    var result = [];
    for (var i = 0; i < users.length; i++) {
      if (users[i].status === 'approved') {
        result.push({
          uid: users[i].id,
          displayName: users[i].displayName || users[i].email
        });
      }
    }
    return { success: true, data: result };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 取得報帳聯絡人列表
 * 對應：GET /api/users/reimbursement-contacts
 * @returns {Object}
 */
function getReimbursementContacts() {
  try {
    requireApproved();
    var users = getAllRows(SHEET_NAMES.USERS, USER_HEADERS);
    var result = [];
    for (var i = 0; i < users.length; i++) {
      var roles = users[i].roles;
      if (typeof roles === 'string') {
        try { roles = JSON.parse(roles); } catch (e) { roles = []; }
      }
      if (Array.isArray(roles) && roles.indexOf(ROLES.REIMBURSEMENT_CONTACT) !== -1) {
        result.push({
          uid: users[i].id,
          displayName: users[i].displayName || users[i].email
        });
      }
    }
    return { success: true, data: result };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 更新使用者通知偏好
 * 對應：PUT /api/user/preferences
 * @param {Object} prefs - { wantsNewRequestNotification, wantsPurchaseCompleteNotification }
 * @returns {Object}
 */
function updateUserPreferences(prefs) {
  try {
    var profile = requireApproved();
    var sheet = getSheet(SHEET_NAMES.USERS);
    var rowIndex = findRowById(sheet, profile.id);
    if (rowIndex === -1) {
      throw new Error('找不到使用者資料');
    }

    var updates = {};
    if (prefs.wantsNewRequestNotification !== undefined) {
      updates.wantsNewRequestNotification = !!prefs.wantsNewRequestNotification;
    }
    if (prefs.wantsPurchaseCompleteNotification !== undefined) {
      updates.wantsPurchaseCompleteNotification = !!prefs.wantsPurchaseCompleteNotification;
    }

    if (Object.keys(updates).length === 0) {
      throw new Error('至少需要提供一個偏好設定');
    }

    updateRow_(SHEET_NAMES.USERS, USER_HEADERS, rowIndex, updates);
    return { success: true, data: updates };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 取得財務人員列表（排除當前使用者）
 * 對應：GET /api/finance-staff
 * @returns {Object}
 */
function getFinanceStaff() {
  try {
    var profile = requireRole([ROLES.FINANCE_STAFF, ROLES.TREASURER, ROLES.ADMIN]);
    var users = getAllRows(SHEET_NAMES.USERS, USER_HEADERS);
    var result = [];
    for (var i = 0; i < users.length; i++) {
      if (users[i].id === profile.id) continue; // 排除自己
      var roles = users[i].roles;
      if (typeof roles === 'string') {
        try { roles = JSON.parse(roles); } catch (e) { roles = []; }
      }
      if (!Array.isArray(roles)) continue;
      if (roles.indexOf(ROLES.FINANCE_STAFF) !== -1 || roles.indexOf(ROLES.TREASURER) !== -1) {
        result.push({
          uid: users[i].id,
          displayName: users[i].displayName || users[i].email
        });
      }
    }
    return { success: true, data: result };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 更新使用者顯示名稱
 * @param {string} newDisplayName - 新的顯示名稱
 * @returns {Object}
 */
function updateDisplayName(newDisplayName) {
  try {
    var profile = getCurrentUserProfile();
    if (!newDisplayName || newDisplayName.trim().length === 0) {
      throw new Error('顯示名稱不能為空');
    }
    var sheet = getSheet(SHEET_NAMES.USERS);
    var rowIndex = findRowById(sheet, profile.id);
    if (rowIndex === -1) {
      throw new Error('找不到使用者資料');
    }
    updateRow_(SHEET_NAMES.USERS, USER_HEADERS, rowIndex, { displayName: newDisplayName.trim() });
    return { success: true, data: { displayName: newDisplayName.trim() } };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 取得當前使用者顯示名稱
 * 對應：getUserDisplayNameCallable
 * @returns {Object}
 */
function getCurrentUserName() {
  try {
    var profile = getCurrentUserProfile();
    return { success: true, data: { displayName: profile.displayName } };
  } catch (e) {
    return { success: false, error: e.message };
  }
}
