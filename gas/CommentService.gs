/**
 * 留言管理服務
 * 對應原始 API：POST/DELETE /api/requirements/:reqId/comments
 */

/**
 * 新增留言
 * 對應：POST /api/requirements/:reqId/comments
 * @param {string} reqId - 採購需求 ID
 * @param {Object} data - { text: string }
 * @returns {Object}
 */
function addComment(reqId, data) {
  try {
    var profile = requireApproved();

    if (!data.text || data.text.trim().length === 0) {
      throw new Error('留言內容不能為空');
    }

    // 驗證需求存在
    var reqSheet = getSheet(SHEET_NAMES.REQUIREMENTS);
    var reqRow = findRowById(reqSheet, reqId);
    if (reqRow === -1) {
      throw new Error('找不到對應的採購需求');
    }

    var newComment = {
      id: generateId(),
      requirementId: reqId,
      text: data.text.trim(),
      userId: profile.id,
      authorName: profile.displayName,
      createdAt: nowISO()
    };

    appendRow_(SHEET_NAMES.COMMENTS, COMMENT_HEADERS, newComment);
    return { success: true, data: newComment };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 刪除留言
 * 對應：DELETE /api/requirements/:reqId/comments/:commentId
 * @param {string} reqId - 採購需求 ID
 * @param {string} commentId - 留言 ID
 * @returns {Object}
 */
function deleteComment(reqId, commentId) {
  try {
    var profile = requireApproved();
    var sheet = getSheet(SHEET_NAMES.COMMENTS);
    var rowIndex = findRowById(sheet, commentId);
    if (rowIndex === -1) {
      throw new Error('找不到此留言');
    }

    // 讀取留言資料
    var commentRow = sheet.getRange(rowIndex, 1, 1, COMMENT_HEADERS.length).getValues()[0];
    var comment = rowToObject(COMMENT_HEADERS, commentRow);

    // 驗證留言屬於指定需求
    if (comment.requirementId !== reqId) {
      throw new Error('此留言不屬於指定的採購需求');
    }

    // 只有留言作者可以刪除
    if (comment.userId !== profile.id) {
      throw new Error('只有留言作者可以刪除此留言');
    }

    deleteRow_(SHEET_NAMES.COMMENTS, rowIndex);
    return { success: true, message: '留言已刪除' };
  } catch (e) {
    return { success: false, error: e.message };
  }
}
