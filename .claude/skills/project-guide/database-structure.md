# Firestore 資料結構與安全規則

---

## 1. Collections 總覽

```
Firestore
├── users/{uid}                    ← 使用者資料、角色、偏好設定
├── requirements/{id}              ← 採購需求
│   └── comments/{commentId}       ← 留言子集合
└── tithe/{taskId}                 ← 奉獻計算任務
    └── dedications/{dedicationId} ← 各項奉獻記錄
```

---

## 2. users Collection

### 文件路徑：`users/{uid}`

| 欄位 | 型別 | 說明 | 建立時機 |
|------|------|------|---------|
| `email` | string | 使用者 Email | Trigger: createuserprofile |
| `displayName` | string | 顯示名稱 | Trigger: createuserprofile |
| `status` | string | 帳號狀態：`'pending'` \| `'approved'` | Trigger（預設 pending），管理員修改 |
| `roles` | array\<string\> | 角色列表 | Trigger（預設 `['user']`），管理員修改 |
| `wantsNewRequestNotification` | boolean | 是否接收新採購通知 | 使用者偏好設定 |
| `wantsPurchaseCompleteNotification` | boolean | 是否接收採購完成通知 | 使用者偏好設定 |
| `createdAt` | Timestamp | 建立時間 | Trigger: serverTimestamp |

### 角色類型

| 角色 | 說明 | 可存取功能 |
|------|------|-----------|
| `user` | 基本使用者 | 建立/編輯/刪除自己的採購需求 |
| `admin` | 管理員 | 完整存取所有功能 |
| `finance_staff` | 財務人員 | 奉獻任務的建立與管理 |
| `treasurer` | 司庫 | 奉獻任務的建立與管理 |
| `reimbursementContact` | 報帳聯絡人 | 接收報帳轉交、管理報帳流程 |

### 帳號狀態

| 狀態 | 說明 | 影響 |
|------|------|------|
| `pending` | 待核准 | API 回傳 403、部分前端功能禁用 |
| `approved` | 已核准 | 完整存取（依角色） |

---

## 3. requirements Collection

### 文件路徑：`requirements/{id}`

**基本欄位（所有狀態）：**

| 欄位 | 型別 | 必填 | 說明 |
|------|------|------|------|
| `userId` | string | ✓ | 建立者 UID |
| `requesterName` | string | ✓ | 申請者名稱 |
| `text` | string | ✓ | 需求標題 |
| `description` | string | ✗ | 需求描述 |
| `accountingCategory` | string | ✗ | 會計類別（如 "2.3.1 設備"） |
| `priority` | string | ✓ | `'general'`（預設）\| `'urgent'` |
| `status` | string | ✓ | `'pending'` \| `'purchased'` |
| `createdAt` | Timestamp | ✓ | 建立時間（serverTimestamp） |
| `updatedAt` | Timestamp | ✓ | 更新時間（serverTimestamp） |

**已採購狀態額外欄位（status === 'purchased'）：**

| 欄位 | 型別 | 說明 |
|------|------|------|
| `purchaseAmount` | number | 採購金額（> 0） |
| `purchaseDate` | string | 採購日期（ISO 格式） |
| `purchaserId` | string | 採購者 UID |
| `purchaserName` | string | 採購者名稱 |
| `purchaseNotes` | string | 採購備註（清除 HTML，最長 500 字元） |
| `reimbursementerId` | string | 報帳負責人 UID |
| `reimbursementerName` | string | 報帳負責人名稱 |

### comments 子集合

**文件路徑：** `requirements/{id}/comments/{commentId}`

| 欄位 | 型別 | 說明 |
|------|------|------|
| `text` | string | 留言內容 |
| `userId` | string | 留言者 UID |
| `authorName` | string | 留言者名稱 |
| `createdAt` | Timestamp | 留言時間（serverTimestamp） |

---

## 4. tithe Collection

### 文件路徑：`tithe/{taskId}`

**基本欄位：**

| 欄位 | 型別 | 說明 |
|------|------|------|
| `treasurerUid` | string | 司庫 UID |
| `treasurerName` | string | 司庫名稱 |
| `financeStaffUid` | string | 配對的財務人員 UID |
| `financeStaffName` | string | 財務人員名稱 |
| `status` | string | `'in-progress'` \| `'completed'` |
| `calculationTimestamp` | Timestamp | 任務建立時間（serverTimestamp） |

**完成後額外欄位（status === 'completed'）：**

| 欄位 | 型別 | 說明 |
|------|------|------|
| `completedAt` | Timestamp | 完成時間 |
| `summary` | object | 彙總資料 |
| `summary.totalAmount` | number | 總金額 |
| `summary.byCategory` | object | 各類別金額，如 `{ "十一": 30000, "感恩": 15000 }` |

### dedications 子集合

**文件路徑：** `tithe/{taskId}/dedications/{dedicationId}`

| 欄位 | 型別 | 說明 |
|------|------|------|
| `dedicationDate` | string | 奉獻日期 |
| `dedicatorId` | string | 奉獻者編號（如 "B0001"） |
| `dedicationCategory` | string | 類別：十一/感恩/主日/宣教/特別/專案/裝潢/指定/慈惠/植堂 |
| `amount` | number | 金額 |
| `method` | string | `'cash'`（現金）\| `'cheque'`（支票） |
| `createdAt` | Timestamp | 建立時間 |

---

## 5. 安全規則（firestore.rules）

### Helper 函式

```javascript
function getUserData() {
  return get(/databases/$(database)/documents/users/$(request.auth.uid)).data;
}

function hasRole(role) {
  return role in getUserData().roles;
}
```

### users Collection 規則

```
讀取：使用者讀取自己的文件 OR 管理員
建立：僅管理員
更新：管理員 OR 使用者更新自己的文件（但不能修改 roles 和 status）
刪除：僅管理員
```

**重點**：一般使用者無法自行修改角色或帳號狀態，防止權限提升攻擊。

### requirements Collection 規則

```
讀取：所有已驗證使用者
建立：已驗證使用者 AND userId === auth.uid
更新：已驗證使用者 AND resource.data.userId === auth.uid
刪除：已驗證使用者 AND resource.data.userId === auth.uid
```

**注意**：Firestore 規則只檢查 `userId` 欄位。但後端 API 有額外的業務邏輯檢查（如轉移只能由當前報帳負責人執行）。

### tithe Collection 規則

```
讀取：具有 finance_staff、treasurer 或 admin 角色的使用者
寫入：任務的 treasurerUid 或 financeStaffUid 或 admin
```

### dedications 子集合規則

```
讀取：具有 finance_staff、treasurer 或 admin 角色的使用者
寫入：父任務的 treasurerUid 或 financeStaffUid 或 admin
```

---

## 6. 索引

目前 `firestore.indexes.json` 為空（無自訂索引），依賴 Firestore 自動建立的單欄位索引。

若查詢效能不佳，可能需要為以下常見查詢新增複合索引：
- `requirements` 按 `status` + `createdAt` 排序
- `users` 按 `roles` array-contains + `status`

---

## 7. 資料關聯圖

```
users/{uid}
  │
  ├── 建立 → requirements/{id}  [userId = uid]
  │            ├── 採購 → purchaserId
  │            ├── 報帳 → reimbursementerId
  │            └── comments/{commentId} [userId = commenterUid]
  │
  └── 參與 → tithe/{taskId}  [treasurerUid / financeStaffUid]
               └── dedications/{dedicationId}
```
