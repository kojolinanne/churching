# 前端架構詳細參考

## 1. 路由與主應用程式（App.jsx）

### 路由定義

```jsx
<Routes>
  <Route path="/purchase" element={<PurchaseRequestBoard />} />
  <Route path="/tithing" element={<TithingTaskList />} />
  <Route path="/tithing/:taskId" element={<TithingTaskDetail />} />
  <Route path="/" element={<Navigate to="/purchase" />} />
</Routes>
```

- 所有頁面使用 `React.lazy()` + `Suspense` 進行代碼分割
- 導覽列使用自訂 `NavLink` 元件，根據 `useLocation()` 切換 active 樣式
- Header 顯示「BQ GRACE CHURCH」標題，右側為登入按鈕或 ProfileMenu

### Provider 層級

```
<ThemeProvider>
  <AuthProvider>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </AuthProvider>
</ThemeProvider>
```

---

## 2. Context 狀態管理

### AuthContext（client/AuthContext.jsx）

**提供的狀態：**

| 狀態 | 型別 | 說明 |
|------|------|------|
| `currentUser` | Firebase User \| null | Firebase Auth 使用者物件 |
| `userProfile` | Object \| null | Firestore 使用者文件（roles, status, preferences） |
| `userRoles` | string[] | 使用者角色陣列 |
| `isReimburser` | boolean | 是否為報帳聯絡人 |
| `loading` | boolean | 驗證初始化狀態 |

**提供的函式：**

| 函式 | 參數 | 說明 |
|------|------|------|
| `login(email, password)` | string, string | Email/密碼登入 |
| `signUp(name, email, password)` | string, string, string | 註冊帳號（含更新 displayName） |
| `signInWithGoogle()` | — | Google OAuth 登入 |
| `logout()` | — | 登出 |
| `updateUserProfile(profileData)` | Object | 更新 displayName（含 reload + refresh token） |
| `updateUserPreferences(prefs)` | Object | 更新 Firestore 偏好設定 |

**運作機制：**
1. `onAuthStateChanged` 監聽驗證狀態變化
2. 驗證成功後從 Firestore `users/{uid}` 讀取角色與狀態
3. 透過 `useAuth()` hook 對外提供狀態

### ThemeContext（client/ThemeContext.jsx）

**提供的狀態與函式：**

| 名稱 | 型別 | 說明 |
|------|------|------|
| `theme` | 'light' \| 'dark' | 當前主題（持久化至 localStorage） |
| `isDark` | boolean | 是否為深色模式 |
| `isLight` | boolean | 是否為淺色模式 |
| `toggleTheme()` | function | 切換主題 |
| `setTheme(theme)` | function | 直接設定主題 |

- 將 `dark` class 加到 `document.documentElement` 和 `document.body`
- Tailwind 使用 `dark:` 前綴樣式

---

## 3. 頁面元件詳細說明

### 3.1 PurchaseRequestBoard（client/PurchaseRequestBoard.jsx）

**最大且最複雜的元件**，負責採購需求的完整生命週期管理。

#### 核心狀態

```javascript
requests              // 採購需求陣列（Firestore onSnapshot 即時同步）
purchaseRecords       // 已採購記錄
selectedRecordIds     // 批次操作勾選的記錄 ID
viewMode              // 'grid' | 'list'（需求列表顯示模式）
recordsViewMode       // 'grid' | 'list'（記錄列表顯示模式）
filter                // 篩選條件（status）
sortBy                // 排序方式（newest / oldest）
filterPurchaserUid    // 依採購者篩選
filterReimburserUid   // 依報帳負責人篩選
filterStartDate       // 起始日期篩選
filterEndDate         // 結束日期篩選
```

#### Modal 狀態

```javascript
showModal             // 新增採購需求 Modal
showPurchaseModal     // 記錄採購 Modal
showRecordsModal      // 查看記錄 Modal
showTransferModal     // 轉移報帳負責人 Modal
showEditCategoryModal // 編輯會計類別 Modal
showToast             // Toast 通知顯示
```

#### 功能清單

1. **即時資料同步**：Firestore `onSnapshot` 監聽 `requirements` collection
2. **Grid/List 視圖切換**：響應式設計，支援兩種顯示模式
3. **進階篩選**：依狀態、採購者、報帳負責人、日期範圍篩選
4. **排序**：最新/最舊
5. **批次匯出 PDF**：勾選多筆記錄後匯出轉帳傳票
6. **留言系統**：新增/刪除留言（comments 子集合）
7. **狀態轉換**：pending → purchased → pending（退回）
8. **編輯需求**：標題、描述、優先順序、會計類別
9. **轉移報帳負責人**：僅當前負責人可操作
10. **Toast 通知**：成功/錯誤回饋

#### 呼叫的 API 端點

```
GET    /api/requirements               ← 取得所有需求（初始載入）
POST   /api/requirements               ← 建立新需求
PUT    /api/requirements/:id           ← 更新需求（含採購狀態變更）
DELETE /api/requirements/:id           ← 刪除需求
PUT    /api/requirements/:id/transfer  ← 轉移報帳負責人
POST   /api/requirements/:reqId/comments     ← 新增留言
DELETE /api/requirements/:reqId/comments/:id  ← 刪除留言
GET    /api/users                      ← 取得使用者列表（用於篩選器）
```

#### 採購狀態流轉詳細邏輯

```
pending（待處理）
  │
  ├── 「標記為已採購」
  │   ├── 必填：purchaseAmount（金額 > 0）
  │   ├── 自動記錄：purchaserId, purchaserName, purchaseDate
  │   ├── 自動指派：reimbursementerId（若未指定）
  │   ├── 可選：purchaseNotes（備註，最長 500 字元，HTML 標籤清除）
  │   └── 觸發：sendPurchaseCompleteNotification（通知原申請者）
  │
  └── purchased（已採購）
      │
      └── 「退回待處理」
          ├── 權限：僅採購者本人可退回
          └── 清除：purchaseAmount, purchaserId, purchaserName, purchaseDate
```

---

### 3.2 TithingTaskList（client/TithingTaskList.jsx）

#### 核心狀態

```javascript
tasks             // 奉獻任務陣列
financeStaffList  // 財務人員列表（用於選擇）
isModalOpen       // 建立任務 Modal
error, loading    // 請求狀態
```

#### 功能

1. 載入奉獻任務列表（需 finance_staff/treasurer 角色）
2. 建立新任務：選擇配對的財務人員
3. 表格顯示：日期、司庫、財務人員、狀態、操作
4. 連結到任務詳情頁

#### 呼叫的 API

```
GET  /api/tithe-tasks     ← 取得任務列表
POST /api/tithe-tasks     ← 建立新任務
GET  /api/finance-staff   ← 取得財務人員列表
```

#### 錯誤處理

```javascript
// 特殊錯誤碼處理
ACCOUNT_NOT_APPROVED → 「您的帳號尚未獲得核准」
INSUFFICIENT_PERMISSIONS → 「您沒有存取此功能的權限」
```

---

### 3.3 TithingTaskDetail（client/TithingTaskDetail.jsx）

#### 核心狀態

```javascript
task          // 任務文件（Firestore onSnapshot 即時更新）
dedications   // 奉獻記錄陣列（subcollection onSnapshot）
isCompleting  // 完成任務中
isExporting   // 匯出 PDF 中
```

#### 功能

1. **即時監聽**：`onSnapshot` 監聽 `tithe/{taskId}` 和 `tithe/{taskId}/dedications`
2. **條件渲染**：
   - 進行中 → 顯示 `DedicationEntryForm`（可新增記錄）
   - 已完成 → 隱藏表單，顯示匯出按鈕 + `AggregationSummary`
3. **完成任務**：確認對話框 → 呼叫 Callable Function `completeTithingTask`
4. **匯出 PDF**：呼叫 `tithingPdfGenerator` 產生奉獻報告

#### 即時資料來源

```javascript
// 任務本體
onSnapshot(doc(firestore, 'tithe', taskId))

// 奉獻記錄子集合
onSnapshot(collection(firestore, 'tithe', taskId, 'dedications'))
```

---

## 4. 共用元件

### 4.1 EditRequestModal

- **用途**：編輯採購需求的標題、描述、優先順序、會計類別
- **驗證**：標題 2-100 字元、描述最長 500 字元
- **API**：`PUT /api/requirements/:id`
- **互動**：ESC 關閉、點擊外部關閉、即時欄位驗證

### 4.2 TransferReimbursementModal

- **用途**：將報帳負責人轉移給其他聯絡人
- **流程**：載入聯絡人列表 → 選擇 → 確認 → 執行
- **API**：`GET /api/users/reimbursement-contacts` → `PUT /api/requirements/:id/transfer`
- **重試機制**：依錯誤類型（timeout、permission、auth、network、server）顯示不同圖示與訊息

### 4.3 EditCategoryModal

- **用途**：修改已採購記錄的會計類別
- **元件**：整合 `CategorySelector`
- **互動**：儲存中禁止關閉

### 4.4 CategorySelector

- **用途**：階層式會計類別選擇（從 `acount_catagory.json` 載入）
- **實作**：遞迴元件 `CategoryItem` 處理巢狀結構
- **顯示**：麵包屑路徑（Parent > Child）

### 4.5 ToastNotification

- **位置**：固定在右上角
- **類型**：success、error、warning、info
- **錯誤子類型**：network、timeout、permission、auth、validation、not_found
- **功能**：自動消失（預設 5000ms）、重試按鈕（network 類型）

### 4.6 ProfileMenu

- **功能**：編輯顯示名稱、通知偏好設定（新採購通知、採購完成通知）、主題切換、登出
- **條件**：帳號必須為 approved 才能修改通知偏好

### 4.7 LoginModal

- **模式**：登入 / 註冊切換
- **方式**：Email + 密碼、Google OAuth
- **驗證**：密碼確認、強度提示
- **錯誤**：auth/email-already-in-use、auth/weak-password 等

---

## 5. 奉獻功能元件

### 5.1 DedicationEntryForm

**欄位：**

| 欄位 | 型別 | 必填 | 說明 |
|------|------|------|------|
| dedicationDate | date | ✓ | 奉獻日期（預設今天） |
| dedicatorId | text | ✓ | 奉獻者編號（如 B0001） |
| dedicationCategory | select | ✓ | 類別：十一/感恩/主日/宣教/特別/專案/裝潢/指定/慈惠/植堂 |
| amount | number | ✓ | 金額 |
| method | radio | ✓ | cash（現金）/ cheque（支票） |

### 5.2 LoggedDedicationsList

- Firestore `onSnapshot` 即時監聽子集合
- 表格顯示：日期、奉獻者編號、類別、金額、方式
- 排序：`createdAt` 降冪

### 5.3 AggregationSummary

- 顯示各類別彙總金額
- 系統健康檢查（驗證資料一致性）
- 現金/支票分類計算
- 包含 `PaymentBreakdownDisplay` 子元件

### 5.4 PaymentBreakdownDisplay

- 視覺化：現金金額 + 支票金額 = 總計
- 響應式：桌面橫向 / 手機直向
- 僅有支票記錄時才顯示

---

## 6. 工具函式

### 6.1 paymentCalculationUtils.js

| 函式 | 用途 |
|------|------|
| `validateDedication(dedication, index)` | 驗證單筆奉獻：金額、方式、類別、編號、日期 |
| `calculatePaymentBreakdown(dedications)` | 計算現金 vs 支票總額，回傳 `{cashTotal, chequeTotal, hasCheque}` |
| `validateCalculationConsistency(breakdown, totalAmount)` | 驗證計算結果與彙總金額一致 |
| `formatAmount(amount)` | 格式化金額（locale string） |
| `performHealthCheck(dedications, totalAmount)` | 系統驗證 |

### 6.2 pdfGenerator.js — 採購轉帳傳票

- **函式**：`generateVoucherPDF(records, currentUser)`
- **內容**：「轉帳傳票」文件，含會計類別、描述、金額表格
- **日期**：民國格式
- **字體**：NotoSansTC-Regular.ttf（中文支援）
- **特殊**：透過 Callable Function 取得製表人名稱

### 6.3 tithingPdfGenerator.js — 奉獻報告

- **函式**：`generateTithingReport(task, dedications)`
- **內容**：雙欄佈局 — 收入摘要 + 明細表
- **字體**：NotoSansTC-Regular.ttf
- **日期**：Firestore Timestamp → 可讀格式

---

## 7. API 請求模式

### 標準驗證標頭

```javascript
const token = await currentUser.getIdToken();
const config = { headers: { 'Authorization': `Bearer ${token}` } };
const res = await axios.get('/api/requirements', config);
```

### 三層錯誤處理模式

```javascript
try {
  const res = await axios.get('/api/endpoint', config);
} catch (err) {
  if (err.response) {
    // 伺服器回應非 2xx：檢查 err.response.status 和 err.response.data.code
    const code = err.response.data.code;
    switch (code) {
      case 'ACCOUNT_NOT_APPROVED': /* ... */ break;
      case 'INSUFFICIENT_PERMISSIONS': /* ... */ break;
      // ...
    }
  } else if (err.request) {
    // 網路請求失敗（無回應）
  } else {
    // 其他錯誤（設定等）
  }
}
```

---

## 8. 前端開發規範

1. **元件風格**：React 函式元件 + Hooks，不使用 Class Components
2. **樣式**：統一 Tailwind CSS utility classes，避免自訂 CSS
3. **圖示**：`lucide-react`
4. **HTTP**：`axios`，所有請求包含完整錯誤處理
5. **深色模式**：使用 `dark:` 前綴，搭配 `transition-theme`
6. **語言**：程式碼註解與 UI 文字統一繁體中文
7. **修改標示**：核心邏輯修改使用 `--- ▼▼▼ / ▲▲▲ ---` 標記

### 自訂色彩系統（tailwind.config.js）

| 用途 | 淺色 | 深色 |
|------|------|------|
| 主色 | glory-red `#A91D22` | dark-primary `#E5484D` |
| 強調 | holy-gold `#E4B869` | dark-accent `#FFD479` |
| 背景 | cloud-white `#F8F9FA` | dark-background `#121212` |
| 表面 | `#FFFFFF` | dark-surface `#1A1A1A` |
| 文字 | text-main `#222222` | dark-text-main `#EAEAEA` |
