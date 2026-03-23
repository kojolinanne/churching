/**
 * 身份驗證與權限管理
 * 使用 Google Apps Script 的 Session.getActiveUser() 進行身份驗證
 */

/**
 * 取得當前登入使用者的 email
 * @returns {string}
 */
function getCurrentUserEmail() {
  var email = Session.getActiveUser().getEmail();
  if (!email) {
    throw new Error('無法取得使用者身份，請確認您已登入 Google 帳號');
  }
  return email;
}

/**
 * 取得當前使用者的完整資料，若使用者不存在則自動建立
 * @returns {Object} 使用者資料物件
 */
function getCurrentUserProfile() {
  var email = getCurrentUserEmail();
  var users = getAllRows(SHEET_NAMES.USERS, USER_HEADERS);

  for (var i = 0; i < users.length; i++) {
    if (users[i].email === email) {
      // 確保 roles 是陣列
      if (typeof users[i].roles === 'string') {
        try {
          users[i].roles = JSON.parse(users[i].roles);
        } catch (e) {
          users[i].roles = ['user'];
        }
      }
      if (!Array.isArray(users[i].roles)) {
        users[i].roles = ['user'];
      }
      return users[i];
    }
  }

  // 使用者不存在，自動建立（對應 Firebase 的 createuserprofile trigger）
  var newUser = {
    id: generateId(),
    email: email,
    displayName: email.split('@')[0],
    status: 'pending',
    roles: ['user'],
    wantsNewRequestNotification: false,
    wantsPurchaseCompleteNotification: false,
    createdAt: nowISO()
  };
  appendRow_(SHEET_NAMES.USERS, USER_HEADERS, newUser);
  return newUser;
}

/**
 * 驗證當前使用者帳號已被核准
 * @returns {Object} 使用者資料
 */
function requireApproved() {
  var profile = getCurrentUserProfile();
  if (profile.status !== 'approved') {
    throw new Error('ACCOUNT_NOT_APPROVED: 您的帳號尚未通過審核，請聯繫管理員');
  }
  return profile;
}

/**
 * 驗證當前使用者擁有指定角色之一
 * @param {Array<string>} requiredRoles - 允許的角色陣列
 * @returns {Object} 使用者資料
 */
function requireRole(requiredRoles) {
  var profile = requireApproved();
  var userRoles = profile.roles || [];

  var hasRole = false;
  for (var i = 0; i < requiredRoles.length; i++) {
    if (userRoles.indexOf(requiredRoles[i]) !== -1) {
      hasRole = true;
      break;
    }
  }

  if (!hasRole) {
    throw new Error('INSUFFICIENT_PERMISSIONS: 您沒有執行此操作的權限，需要角色：' + requiredRoles.join(', '));
  }
  return profile;
}

/**
 * 檢查使用者是否為報帳聯絡人
 * @param {Object} profile - 使用者資料
 * @returns {boolean}
 */
function isReimbursementContact(profile) {
  var roles = profile.roles || [];
  return roles.indexOf(ROLES.REIMBURSEMENT_CONTACT) !== -1;
}

/**
 * 檢查使用者是否有財務角色
 * @param {Object} profile - 使用者資料
 * @returns {boolean}
 */
function hasFinanceRole(profile) {
  var roles = profile.roles || [];
  return roles.indexOf(ROLES.FINANCE_STAFF) !== -1 ||
         roles.indexOf(ROLES.TREASURER) !== -1 ||
         roles.indexOf(ROLES.ADMIN) !== -1;
}

/**
 * 取得使用者資料（供前端呼叫）
 * 同時處理自動建立使用者的邏輯
 * @returns {Object} 使用者資料
 */
function getAuthInfo() {
  try {
    var profile = getCurrentUserProfile();
    return {
      success: true,
      user: {
        id: profile.id,
        email: profile.email,
        displayName: profile.displayName,
        status: profile.status,
        roles: profile.roles,
        wantsNewRequestNotification: profile.wantsNewRequestNotification,
        wantsPurchaseCompleteNotification: profile.wantsPurchaseCompleteNotification,
        isReimburser: isReimbursementContact(profile),
        hasFinanceRole: hasFinanceRole(profile)
      }
    };
  } catch (e) {
    return {
      success: false,
      error: e.message
    };
  }
}
