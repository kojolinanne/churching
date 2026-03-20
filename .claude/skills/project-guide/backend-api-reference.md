# 後端 API 完整參考

所有端點位於 `functions/index.js`，以 Express.js 處理，前綴為 `/api`。

---

## 1. 中介軟體

### verifyFirebaseToken

**位置**：functions/index.js:259-297

驗證 Firebase ID Token，並從 Firestore 讀取使用者資料。

**流程：**
1. 從 `Authorization: Bearer <token>` 取得 Token
2. `admin.auth().verifyIdToken(token)` 驗證
3. 從 Firestore `users/{uid}` 讀取使用者文件
4. 檢查 `status === 'approved'`
5. 合併 Token claims + Firestore 資料到 `req.user`

**錯誤回應：**

| 狀態碼 | 情境 |
|--------|------|
| 401 | 缺少或格式錯誤的 Authorization header |
| 401 | Token 驗證失敗 |
| 403 | 帳號未核准（status !== 'approved'） |

### verifyRole(allowedRoles)

**位置**：functions/index.js:305-322

工廠函式，回傳檢查使用者角色的中介軟體。

```javascript
// 使用範例
router.get('/tithe-tasks', verifyFirebaseToken, verifyRole(['finance_staff', 'treasurer']), handler);
```

**錯誤回應：**

| 狀態碼 | code | 情境 |
|--------|------|------|
| 403 | INSUFFICIENT_PERMISSIONS | 使用者不具備所需角色 |

---

## 2. RESTful API 端點

### GET /api/health

健康檢查，無需驗證。

**回應：**
```json
{ "status": "UP", "message": "BQ Grace Church API is running" }
```

---

### GET /api/users

取得所有 Firebase Auth 使用者。

**驗證**：`verifyFirebaseToken`

**回應（200）：**
```json
[
  { "uid": "abc123", "displayName": "王小明" },
  { "uid": "def456", "displayName": "李大華" }
]
```

---

### GET /api/users/reimbursement-contacts

取得具有 `reimbursementContact` 角色的使用者。

**驗證**：`verifyFirebaseToken`

**流程：**
1. 查詢 Firestore `users` where `roles` array-contains `reimbursementContact`
2. 批次從 Firebase Auth 取得 displayName

**回應（200）：**
```json
[
  { "uid": "abc123", "displayName": "張報帳" }
]
```

---

### PUT /api/user/preferences

更新使用者通知偏好。

**驗證**：`verifyFirebaseToken`（帳號必須為 approved）

**請求 Body：**
```json
{
  "wantsNewRequestNotification": true,       // boolean（可選）
  "wantsPurchaseCompleteNotification": false  // boolean（可選）
}
```

**回應（200）：**
```json
{
  "message": "偏好設定已更新",
  "preferences": {
    "wantsNewRequestNotification": true,
    "wantsPurchaseCompleteNotification": false
  }
}
```

**錯誤：**

| 狀態碼 | code | 情境 |
|--------|------|------|
| 400 | — | 值不是 boolean |
| 403 | ACCOUNT_NOT_APPROVED | 帳號未核准 |

---

### POST /api/requirements

建立新的採購需求。

**驗證**：`verifyFirebaseToken`

**請求 Body：**
```json
{
  "text": "購買投影機",                    // 必填：標題
  "description": "教堂用的投影機",          // 可選：描述
  "accountingCategory": "2.3.1 設備",      // 可選：會計類別
  "priority": "general",                   // 可選：'general'（預設）| 'urgent'
  "status": "pending"                      // 可選：'pending'（預設）| 'purchased'
}
```

**若 `status === 'purchased'`（直接記錄已採購）：**
```json
{
  "text": "購買白板筆",
  "status": "purchased",
  "purchaseAmount": 150,                   // 必填（> 0）
  "purchaseDate": "2024-03-15",            // 可選
  "purchaseNotes": "在文具店購買"           // 可選
}
```

**回應（201）：**
```json
{
  "id": "generatedDocId",
  "text": "購買投影機",
  "description": "教堂用的投影機",
  "userId": "creatorUid",
  "requesterName": "王小明",
  "status": "pending",
  "priority": "general",
  "createdAt": "2024-03-15T10:00:00.000Z",
  "updatedAt": "2024-03-15T10:00:00.000Z"
}
```

**副作用**：若 status 為 `pending`，觸發 `sendNewRequestNotification()` Email 通知。

---

### GET /api/requirements

取得所有採購需求（含留言）。

**驗證**：`verifyFirebaseToken`

**回應（200）：**
```json
[
  {
    "id": "docId",
    "text": "購買投影機",
    "description": "教堂用的投影機",
    "userId": "creatorUid",
    "requesterName": "王小明",
    "status": "pending",
    "priority": "general",
    "accountingCategory": "2.3.1 設備",
    "createdAt": "2024-03-15T10:00:00.000Z",
    "updatedAt": "2024-03-15T10:00:00.000Z",
    "comments": [
      {
        "id": "commentId",
        "text": "需要確認型號",
        "userId": "commenterUid",
        "authorName": "李大華",
        "createdAt": "2024-03-15T11:00:00.000Z"
      }
    ]
  }
]
```

- 排序：`createdAt` 降冪
- 自動填補缺失的 `requesterName`（從 Firebase Auth 查詢）

---

### PUT /api/requirements/:id

更新採購需求（含狀態變更）。

**驗證**：`verifyFirebaseToken`

**使用 Firestore Transaction 確保原子性。**

#### 情境一：標記為已採購

```json
{
  "status": "purchased",
  "purchaseAmount": 5000,                  // 必填（> 0）
  "purchaseDate": "2024-03-15",            // 可選
  "purchaseNotes": "在 PChome 購買"        // 可選（清除 HTML，限 500 字元）
}
```

- 自動記錄：`purchaserId`、`purchaserName`、`purchaseDate`
- 自動指派：`reimbursementerId`（若未指定，取第一個 reimbursementContact）
- 副作用：觸發 `sendPurchaseCompleteNotification()`

#### 情境二：退回待處理

```json
{
  "status": "pending"
}
```

- **權限**：僅採購者本人可退回（`purchaserId === req.user.uid`）
- 清除：`purchaseAmount`、`purchaserId`、`purchaserName`、`purchaseDate`

#### 情境三：一般編輯

```json
{
  "text": "新標題",
  "description": "新描述",
  "priority": "urgent",
  "accountingCategory": "2.4.1 文具"
}
```

**錯誤：**

| 狀態碼 | code | 情境 |
|--------|------|------|
| 404 | NOT_FOUND | 需求不存在 |
| 409 | ALREADY_PURCHASED | 需求已被採購（無法重複標記） |
| 403 | PERMISSION_DENIED | 非採購者嘗試退回 |
| 400 | — | purchaseAmount ≤ 0 或缺失 |

---

### PUT /api/requirements/:id/transfer

轉移報帳負責人。

**驗證**：`verifyFirebaseToken`

**使用 Firestore Transaction。**

**請求 Body：**
```json
{
  "newReimbursementerId": "targetUid",      // 必填
  "newReimbursementerName": "新負責人名"     // 必填
}
```

**權限**：僅當前報帳負責人（`reimbursementerId === req.user.uid`）可執行。

**驗證流程：**
1. 確認需求存在
2. 確認操作者為當前負責人
3. 確認目標使用者存在於 Firebase Auth
4. 確認目標使用者具有 `reimbursementContact` 角色

**回應（200）：**
```json
{
  "message": "報帳負責人已成功轉交",
  "data": {
    "requirementId": "docId",
    "newReimbursementerId": "targetUid",
    "newReimbursementerName": "新負責人名"
  }
}
```

**錯誤：**

| 狀態碼 | code | 情境 |
|--------|------|------|
| 400 | — | 缺少必填參數 |
| 400 | INVALID_TARGET_USER | 目標使用者不存在或無角色 |
| 403 | PERMISSION_DENIED | 非當前報帳負責人 |
| 404 | REQUIREMENT_NOT_FOUND | 需求不存在 |

---

### DELETE /api/requirements/:id

刪除採購需求（含所有留言）。

**驗證**：`verifyFirebaseToken`

**權限**：僅建立者（`userId === req.user.uid`）可刪除。

**流程**：先刪除 `comments` 子集合所有文件，再刪除需求文件。

**回應**：204 No Content

**錯誤：**

| 狀態碼 | code | 情境 |
|--------|------|------|
| 403 | — | 非建立者 |
| 404 | — | 需求不存在 |

---

### POST /api/requirements/:reqId/comments

新增留言。

**驗證**：`verifyFirebaseToken`

**請求 Body：**
```json
{
  "text": "留言內容"    // 必填
}
```

**回應（201）：**
```json
{
  "id": "commentId",
  "text": "留言內容",
  "userId": "commenterUid",
  "authorName": "留言者名",
  "createdAt": "2024-03-15T11:00:00.000Z"
}
```

---

### DELETE /api/requirements/:reqId/comments/:commentId

刪除留言。

**驗證**：`verifyFirebaseToken`

**權限**：僅留言者可刪除。

**回應**：204 No Content

---

### GET /api/tithe-tasks

取得所有奉獻計算任務。

**驗證**：`verifyFirebaseToken` + `verifyRole(['finance_staff', 'treasurer'])`

**回應（200）：**
```json
[
  {
    "id": "taskId",
    "treasurerUid": "uid1",
    "treasurerName": "司庫姓名",
    "financeStaffUid": "uid2",
    "financeStaffName": "財務人員姓名",
    "status": "in-progress",
    "calculationTimestamp": "2024-03-15T10:00:00.000Z"
  }
]
```

- 排序：`calculationTimestamp` 降冪

---

### POST /api/tithe-tasks

建立新的奉獻計算任務。

**驗證**：`verifyFirebaseToken` + `verifyRole(['finance_staff', 'treasurer'])`

**請求 Body：**
```json
{
  "financeStaffUid": "uid2"    // 必填：配對的財務人員 UID
}
```

**回應（201）：**
```json
{
  "id": "newTaskId",
  "treasurerUid": "requestorUid",
  "treasurerName": "司庫姓名",
  "financeStaffUid": "uid2",
  "financeStaffName": "財務人員姓名",
  "status": "in-progress",
  "calculationTimestamp": "2024-03-15T10:00:00.000Z"
}
```

---

### GET /api/finance-staff

取得財務人員列表（排除請求者自己）。

**驗證**：`verifyFirebaseToken` + `verifyRole(['finance_staff', 'treasurer'])`

**回應（200）：**
```json
[
  { "uid": "staffUid", "displayName": "財務人員" }
]
```

---

## 3. Callable Functions

### getUserDisplayNameCallable

**觸發方式**：`httpsCallable(functions, 'getUserDisplayNameCallable')`

**需驗證**：是

**回應：**
```json
{ "displayName": "使用者名稱" }
```

**錯誤**：`not-found`（使用者 profile 不存在）

### completeTithingTask

**觸發方式**：`httpsCallable(functions, 'completeTithingTask')`

**需驗證**：是（finance_staff / treasurer）

**參數：**
```json
{ "taskId": "taskId" }
```

**流程：**
1. 讀取 `tithe/{taskId}/dedications` 所有文件
2. 依 `dedicationCategory` 彙總 `amount`
3. 更新任務：`status = 'completed'`、加入 `summary` 和 `completedAt`

**回應：**
```json
{
  "success": true,
  "summary": {
    "totalAmount": 50000,
    "byCategory": {
      "十一": 30000,
      "感恩": 15000,
      "主日": 5000
    }
  }
}
```

---

## 4. Triggers

### createuserprofile

**觸發條件**：`auth.user().onCreate`（Gen 1 語法）

**動作**：在 Firestore 建立 `users/{uid}` 文件

**建立內容：**
```json
{
  "email": "user@example.com",
  "displayName": "使用者名稱",
  "status": "pending",
  "roles": ["user"],
  "createdAt": "serverTimestamp"
}
```

---

## 5. Email 通知系統

### 設定

使用 Gmail API（OAuth2），需要以下 Firebase Functions 參數：
- `GMAIL_CLIENT_ID`
- `GMAIL_CLIENT_SECRET`
- `GMAIL_REFRESH_TOKEN`
- `GMAIL_SENDER`

### sendNewRequestNotification(requirementData)

**觸發時機**：建立新採購需求（status 為 pending）
**收件者**：所有 `wantsNewRequestNotification === true` 的使用者
**主旨**：`[新採購申請] {requesterName} 申請了 {text}`
**內容**：HTML 格式，含申請人、品項、描述、類別、優先順序

### sendPurchaseCompleteNotification(requirementData, originalRequesterUid)

**觸發時機**：需求標記為已採購
**收件者**：原始申請者（若 `wantsPurchaseCompleteNotification === true`）
**主旨**：`[採購完成通知] {text}`
**內容**：HTML 格式，含金額（TWD 格式）、日期、採購者、備註

---

## 6. 錯誤回應格式

所有 API 錯誤統一回傳：

```json
{
  "message": "使用者友善的繁體中文訊息",
  "code": "MACHINE_READABLE_CODE",
  "error": "詳細錯誤資訊（選填）"
}
```

### 常見 code 值

| code | HTTP | 說明 |
|------|------|------|
| ACCOUNT_NOT_APPROVED | 403 | 帳號尚未核准 |
| INSUFFICIENT_PERMISSIONS | 403 | 權限不足 |
| PERMISSION_DENIED | 403 | 操作權限不足 |
| NOT_FOUND | 404 | 資源不存在 |
| REQUIREMENT_NOT_FOUND | 404 | 採購需求不存在 |
| ALREADY_PURCHASED | 409 | 需求已被採購 |
| INVALID_TARGET_USER | 400 | 目標使用者無效 |
