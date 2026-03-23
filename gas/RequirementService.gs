/**
 * 採購需求管理服務
 * 對應原始 API：POST/GET/PUT/DELETE /api/requirements, PUT /api/requirements/:id/transfer
 */

/**
 * 建立新的採購需求
 * 對應：POST /api/requirements
 * @param {Object} data - 採購需求資料
 * @returns {Object}
 */
function createRequirement(data) {
  try {
    var profile = requireApproved();

    if (!data.text || data.text.trim().length === 0) {
      throw new Error('品名為必填');
    }

    var now = nowISO();
    var newReq = {
      id: generateId(),
      text: data.text.trim(),
      description: (data.description || '').trim(),
      accountingCategory: data.accountingCategory || '',
      priority: data.priority === 'urgent' ? 'urgent' : 'general',
      status: data.status === 'purchased' ? 'purchased' : 'pending',
      userId: profile.id,
      requesterName: profile.displayName,
      purchaseAmount: '',
      purchaseDate: '',
      purchaserId: '',
      purchaserName: '',
      purchaseNotes: '',
      reimbursementerId: '',
      reimbursementerName: '',
      createdAt: now,
      updatedAt: now
    };

    // 若建立時就標記為已購買
    if (newReq.status === 'purchased') {
      if (!data.purchaseAmount || Number(data.purchaseAmount) <= 0) {
        throw new Error('購買金額必須大於 0');
      }
      newReq.purchaseAmount = Number(data.purchaseAmount);
      newReq.purchaseDate = data.purchaseDate || now.split('T')[0];
      newReq.purchaserId = profile.id;
      newReq.purchaserName = profile.displayName;
      newReq.reimbursementerId = data.reimbursementerId || profile.id;
      newReq.reimbursementerName = data.reimbursementerName || profile.displayName;
    }

    appendRow_(SHEET_NAMES.REQUIREMENTS, REQ_HEADERS, newReq);

    // 非同步發送通知（若為待購狀態）
    if (newReq.status === 'pending') {
      try {
        sendNewRequestNotification_(newReq);
      } catch (emailErr) {
        Logger.log('發送通知失敗：' + emailErr.message);
      }
    }

    return { success: true, data: newReq };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 取得所有採購需求（含留言）
 * 對應：GET /api/requirements
 * @returns {Object}
 */
function getRequirements() {
  try {
    requireApproved();
    var requirements = getAllRows(SHEET_NAMES.REQUIREMENTS, REQ_HEADERS);
    var comments = getAllRows(SHEET_NAMES.COMMENTS, COMMENT_HEADERS);

    // 建立留言索引（按 requirementId 分組）
    var commentMap = {};
    for (var c = 0; c < comments.length; c++) {
      var reqId = comments[c].requirementId;
      if (!commentMap[reqId]) commentMap[reqId] = [];
      commentMap[reqId].push(comments[c]);
    }

    // 將留言附加到對應的採購需求
    for (var r = 0; r < requirements.length; r++) {
      requirements[r].comments = commentMap[requirements[r].id] || [];
      // 留言依建立時間排序
      requirements[r].comments.sort(function(a, b) {
        return (a.createdAt || '').localeCompare(b.createdAt || '');
      });
    }

    // 依建立時間降序排列
    requirements.sort(function(a, b) {
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

    return { success: true, data: requirements };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 更新採購需求（標記已購買、還原待購、編輯內容）
 * 對應：PUT /api/requirements/:id
 * @param {string} id - 需求 ID
 * @param {Object} data - 更新資料
 * @returns {Object}
 */
function updateRequirement(id, data) {
  try {
    var profile = requireApproved();
    var sheet = getSheet(SHEET_NAMES.REQUIREMENTS);
    var rowIndex = findRowById(sheet, id);
    if (rowIndex === -1) {
      throw new Error('找不到此採購需求');
    }

    // 讀取目前資料
    var currentRow = sheet.getRange(rowIndex, 1, 1, REQ_HEADERS.length).getValues()[0];
    var current = rowToObject(REQ_HEADERS, currentRow);
    var updates = { updatedAt: nowISO() };

    if (data.status === 'purchased' && current.status === 'pending') {
      // 標記為已購買
      if (!data.purchaseAmount || Number(data.purchaseAmount) <= 0) {
        throw new Error('購買金額必須大於 0');
      }
      updates.status = 'purchased';
      updates.purchaseAmount = Number(data.purchaseAmount);
      updates.purchaseDate = data.purchaseDate || nowISO().split('T')[0];
      updates.purchaserId = profile.id;
      updates.purchaserName = profile.displayName;
      updates.reimbursementerId = data.reimbursementerId || profile.id;
      updates.reimbursementerName = data.reimbursementerName || profile.displayName;

      if (data.purchaseNotes) {
        updates.purchaseNotes = sanitizePurchaseNotes_(data.purchaseNotes);
      }

      updateRow_(SHEET_NAMES.REQUIREMENTS, REQ_HEADERS, rowIndex, updates);

      // 發送購買完成通知
      try {
        var updatedReq = {};
        for (var key in current) updatedReq[key] = current[key];
        for (var key2 in updates) updatedReq[key2] = updates[key2];
        sendPurchaseCompleteNotification_(updatedReq, current.userId);
      } catch (emailErr) {
        Logger.log('發送購買完成通知失敗：' + emailErr.message);
      }

    } else if (data.status === 'pending' && current.status === 'purchased') {
      // 還原為待購（只有購買者可以操作）
      if (current.purchaserId !== profile.id) {
        throw new Error('只有購買者可以還原此需求');
      }
      updates.status = 'pending';
      updates.purchaseAmount = '';
      updates.purchaseDate = '';
      updates.purchaserId = '';
      updates.purchaserName = '';
      updates.purchaseNotes = '';
      updates.reimbursementerId = '';
      updates.reimbursementerName = '';
      updateRow_(SHEET_NAMES.REQUIREMENTS, REQ_HEADERS, rowIndex, updates);

    } else {
      // 一般編輯（文字、描述、類別等）
      if (data.text !== undefined) updates.text = data.text.trim();
      if (data.description !== undefined) updates.description = data.description.trim();
      if (data.accountingCategory !== undefined) updates.accountingCategory = data.accountingCategory;
      if (data.priority !== undefined) updates.priority = data.priority;
      updateRow_(SHEET_NAMES.REQUIREMENTS, REQ_HEADERS, rowIndex, updates);
    }

    return { success: true, message: '需求已更新' };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 轉移報帳負責人
 * 對應：PUT /api/requirements/:id/transfer
 * @param {string} id - 需求 ID
 * @param {Object} data - { newReimbursementerId, newReimbursementerName }
 * @returns {Object}
 */
function transferReimbursement(id, data) {
  try {
    var profile = requireApproved();

    if (!data.newReimbursementerId || !data.newReimbursementerName) {
      throw new Error('請提供新的報帳負責人資料');
    }

    var sheet = getSheet(SHEET_NAMES.REQUIREMENTS);
    var rowIndex = findRowById(sheet, id);
    if (rowIndex === -1) {
      throw new Error('找不到此採購需求');
    }

    var currentRow = sheet.getRange(rowIndex, 1, 1, REQ_HEADERS.length).getValues()[0];
    var current = rowToObject(REQ_HEADERS, currentRow);

    // 只有當前報帳人可以轉移
    if (current.reimbursementerId !== profile.id) {
      throw new Error('只有當前報帳負責人可以轉移此責任');
    }

    // 驗證目標使用者有報帳聯絡人角色
    var users = getAllRows(SHEET_NAMES.USERS, USER_HEADERS);
    var targetUser = null;
    for (var i = 0; i < users.length; i++) {
      if (users[i].id === data.newReimbursementerId) {
        targetUser = users[i];
        break;
      }
    }
    if (!targetUser) {
      throw new Error('找不到目標使用者');
    }
    var targetRoles = targetUser.roles;
    if (typeof targetRoles === 'string') {
      try { targetRoles = JSON.parse(targetRoles); } catch (e) { targetRoles = []; }
    }
    if (!Array.isArray(targetRoles) || targetRoles.indexOf(ROLES.REIMBURSEMENT_CONTACT) === -1) {
      throw new Error('目標使用者不具備報帳聯絡人角色');
    }

    updateRow_(SHEET_NAMES.REQUIREMENTS, REQ_HEADERS, rowIndex, {
      reimbursementerId: data.newReimbursementerId,
      reimbursementerName: data.newReimbursementerName,
      updatedAt: nowISO()
    });

    return { success: true, message: '報帳負責人已轉移' };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 刪除採購需求（連同所有留言）
 * 對應：DELETE /api/requirements/:id
 * @param {string} id - 需求 ID
 * @returns {Object}
 */
function deleteRequirement(id) {
  try {
    var profile = requireApproved();
    var sheet = getSheet(SHEET_NAMES.REQUIREMENTS);
    var rowIndex = findRowById(sheet, id);
    if (rowIndex === -1) {
      throw new Error('找不到此採購需求');
    }

    var currentRow = sheet.getRange(rowIndex, 1, 1, REQ_HEADERS.length).getValues()[0];
    var current = rowToObject(REQ_HEADERS, currentRow);

    // 只有建立者可以刪除
    if (current.userId !== profile.id) {
      throw new Error('只有需求建立者可以刪除此需求');
    }

    // 先刪除所有留言
    deleteRowsByField(SHEET_NAMES.COMMENTS, COMMENT_HEADERS, 'requirementId', id);

    // 再刪除需求本身
    deleteRow_(SHEET_NAMES.REQUIREMENTS, rowIndex);

    return { success: true, message: '需求已刪除' };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 清理購買備註（移除 HTML 標籤，限制長度）
 * @param {string} notes
 * @returns {string}
 */
function sanitizePurchaseNotes_(notes) {
  if (!notes) return '';
  // 移除 HTML 標籤
  var clean = notes.replace(/<[^>]*>/g, '');
  // 限制 500 字元
  if (clean.length > 500) {
    clean = clean.substring(0, 500);
  }
  return clean.trim();
}
