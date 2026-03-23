/**
 * 全域設定常數
 * 定義 Google Sheets 工作表名稱和欄位索引
 */

// --- Google Spreadsheet ID ---
// 部署前請將此值替換為實際的 Spreadsheet ID
const SPREADSHEET_ID = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || '';

// --- 工作表名稱 ---
const SHEET_NAMES = {
  USERS: 'Users',
  REQUIREMENTS: 'Requirements',
  COMMENTS: 'Comments',
  TITHE_TASKS: 'TitheTasks',
  DEDICATIONS: 'Dedications'
};

// --- Users 欄位索引（1-based，對應 Google Sheets 欄位） ---
const USER_COLS = {
  ID: 1,           // A
  EMAIL: 2,        // B
  DISPLAY_NAME: 3, // C
  STATUS: 4,       // D
  ROLES: 5,        // E — JSON 陣列字串
  WANTS_NEW_REQ_NOTIF: 6,       // F
  WANTS_PURCHASE_COMPLETE_NOTIF: 7, // G
  CREATED_AT: 8    // H
};
const USER_HEADERS = ['id', 'email', 'displayName', 'status', 'roles', 'wantsNewRequestNotification', 'wantsPurchaseCompleteNotification', 'createdAt'];

// --- Requirements 欄位索引 ---
const REQ_COLS = {
  ID: 1,                    // A
  TEXT: 2,                  // B
  DESCRIPTION: 3,          // C
  ACCOUNTING_CATEGORY: 4,  // D
  PRIORITY: 5,             // E
  STATUS: 6,               // F
  USER_ID: 7,              // G
  REQUESTER_NAME: 8,       // H
  PURCHASE_AMOUNT: 9,      // I
  PURCHASE_DATE: 10,       // J
  PURCHASER_ID: 11,        // K
  PURCHASER_NAME: 12,      // L
  PURCHASE_NOTES: 13,      // M
  REIMBURSEMENT_ID: 14,    // N
  REIMBURSEMENT_NAME: 15,  // O
  CREATED_AT: 16,          // P
  UPDATED_AT: 17           // Q
};
const REQ_HEADERS = ['id', 'text', 'description', 'accountingCategory', 'priority', 'status', 'userId', 'requesterName', 'purchaseAmount', 'purchaseDate', 'purchaserId', 'purchaserName', 'purchaseNotes', 'reimbursementerId', 'reimbursementerName', 'createdAt', 'updatedAt'];

// --- Comments 欄位索引 ---
const COMMENT_COLS = {
  ID: 1,              // A
  REQUIREMENT_ID: 2,  // B
  TEXT: 3,            // C
  USER_ID: 4,         // D
  AUTHOR_NAME: 5,     // E
  CREATED_AT: 6       // F
};
const COMMENT_HEADERS = ['id', 'requirementId', 'text', 'userId', 'authorName', 'createdAt'];

// --- TitheTasks 欄位索引 ---
const TITHE_COLS = {
  ID: 1,                     // A
  TASK_NAME: 2,              // B
  TREASURER_UID: 3,          // C
  TREASURER_NAME: 4,         // D
  FINANCE_STAFF_UID: 5,      // E
  FINANCE_STAFF_NAME: 6,     // F
  STATUS: 7,                 // G
  CALCULATION_TIMESTAMP: 8,  // H
  SUMMARY_JSON: 9,           // I
  COMPLETED_AT: 10           // J
};
const TITHE_HEADERS = ['id', 'taskName', 'treasurerUid', 'treasurerName', 'financeStaffUid', 'financeStaffName', 'status', 'calculationTimestamp', 'summaryJson', 'completedAt'];

// --- Dedications 欄位索引 ---
const DED_COLS = {
  ID: 1,                   // A
  TASK_ID: 2,              // B
  DEDICATION_DATE: 3,      // C
  DEDICATOR_ID: 4,         // D
  DEDICATION_CATEGORY: 5,  // E
  AMOUNT: 6,               // F
  METHOD: 7,               // G
  CREATED_AT: 8            // H
};
const DED_HEADERS = ['id', 'taskId', 'dedicationDate', 'dedicatorId', 'dedicationCategory', 'amount', 'method', 'createdAt'];

// --- 奉獻科目 ---
const DEDICATION_CATEGORIES = [
  '十一', '感恩', '主日', '宣教', '特別',
  '專案', '裝潢', '指定', '慈惠', '植堂'
];

// --- 使用者角色 ---
const ROLES = {
  ADMIN: 'admin',
  FINANCE_STAFF: 'finance_staff',
  TREASURER: 'treasurer',
  REIMBURSEMENT_CONTACT: 'reimbursementContact',
  USER: 'user'
};
