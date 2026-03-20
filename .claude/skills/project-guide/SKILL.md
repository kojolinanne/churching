---
name: project-guide
description: 教會採購板與奉獻管理系統的完整專案指南。當使用者詢問專案架構、API 端點、資料庫結構、部署方式、開發規範、或需要接手維護時，自動載入此技能提供完整參考。
argument-hint: [章節名稱（可選）：overview | env | frontend | backend | database | testing | deploy | sop]
---

# BQ Grace Church 管理系統 — 完整專案技能指南

本指南涵蓋專案的所有面向，讓維護者或接手者能快速理解並開始開發工作。

---

## 1. 專案總覽

### 1.1 系統定位

結合「採購板 (Purchase Board)」與「奉獻計算 (Tithing Management)」的教會內部 Web 應用程式。

### 1.2 技術堆疊

| 層級 | 技術 | 版本 |
|------|------|------|
| 前端框架 | React + Vite | 18.3.1 / 6.0.0 |
| 樣式 | Tailwind CSS (class-based dark mode) | 3.4.3 |
| 路由 | React Router | 7.6.2 |
| HTTP 客戶端 | Axios | 1.7.2 |
| 圖示 | lucide-react | 0.395.0 |
| PDF 產生 | jsPDF + jspdf-autotable | 3.0.1 / 5.0.2 |
| 後端 | Firebase Functions (Express.js) | 5.1.0 / 4.19.2 |
| 資料庫 | Cloud Firestore | — |
| 身份驗證 | Firebase Authentication | — |
| Email | Gmail API (googleapis) | 153.0.0 |
| 測試 | Vitest + React Testing Library + Supertest | 3.2.4 |
| Node.js | 必須使用 v22 | 22.x |

### 1.3 系統架構圖

```
┌─────────────────────────────────────────────────────┐
│                    使用者瀏覽器                       │
│  React SPA (Vite dev:5173 / Firebase Hosting prod)  │
│  ┌──────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │ 採購看板  │  │ 奉獻任務列表 │  │ 奉獻任務詳情  │  │
│  └────┬─────┘  └──────┬───────┘  └───────┬───────┘  │
│       │               │                  │          │
│  ┌────┴───────────────┴──────────────────┴────┐     │
│  │  AuthContext  │  ThemeContext  │  Axios     │     │
│  └────────────────────┬──────────────────────┘     │
└───────────────────────┼─────────────────────────────┘
                        │ /api/* (Bearer Token)
                        ▼
┌───────────────────────────────────────────────────────┐
│           Firebase Cloud Functions (Express)           │
│  ┌─────────────────┐  ┌────────────────────────────┐  │
│  │ verifyFirebaseToken │  │ verifyRole([roles])     │  │
│  └────────┬────────┘  └────────────┬───────────────┘  │
│           │                        │                  │
│  ┌────────┴────────────────────────┴───────────────┐  │
│  │  REST API  │  Callable Functions  │  Triggers   │  │
│  └────────────────────┬───────────────────────────┘  │
└───────────────────────┼───────────────────────────────┘
                        │
          ┌─────────────┼─────────────┐
          ▼             ▼             ▼
   ┌──────────┐  ┌───────────┐  ┌──────────┐
   │  users   │  │requirements│  │  tithe   │
   │Collection│  │ Collection │  │Collection│
   └──────────┘  │  ├comments │  │├dedications│
                 └───────────┘  └──────────┘
                    Firestore
```

### 1.4 專案檔案結構

```
churching/
├── .claude/skills/project-guide/   ← 你正在閱讀的技能文件
├── client/                         ← React 前端應用程式
│   ├── main.jsx                    ← React 進入點（掛載 Providers）
│   ├── App.jsx                     ← 路由定義 + 導覽列
│   ├── AuthContext.jsx             ← Firebase 身份驗證 Context
│   ├── ThemeContext.jsx            ← 深色/淺色主題 Context
│   ├── firebaseConfig.js           ← Firebase SDK 初始化
│   ├── PurchaseRequestBoard.jsx    ← 採購看板主頁（最大元件）
│   ├── TithingTaskList.jsx         ← 奉獻任務列表頁
│   ├── TithingTaskDetail.jsx       ← 奉獻任務詳情頁
│   ├── DedicationEntryForm.jsx     ← 奉獻資料輸入表單
│   ├── LoggedDedicationsList.jsx   ← 已登記奉獻列表
│   ├── AggregationSummary.jsx      ← 奉獻彙總摘要
│   ├── PaymentBreakdownDisplay.jsx ← 現金/支票分類顯示
│   ├── EditRequestModal.jsx        ← 編輯採購需求 Modal
│   ├── EditCategoryModal.jsx       ← 編輯會計類別 Modal
│   ├── TransferReimbursementModal.jsx ← 轉移報帳負責人 Modal
│   ├── CategorySelector.jsx        ← 階層式會計類別選擇器
│   ├── ToastNotification.jsx       ← 通知訊息元件
│   ├── ProfileMenu.jsx             ← 個人資料選單
│   ├── loginmodal.jsx              ← 登入/註冊 Modal
│   ├── ThemeSwitcher.jsx           ← 主題切換按鈕
│   ├── pdfGenerator.js             ← 採購轉帳傳票 PDF 產生
│   ├── tithingPdfGenerator.js      ← 奉獻報告 PDF 產生
│   ├── paymentCalculationUtils.js  ← 金額計算與驗證工具
│   ├── acount_catagory.json        ← 會計類別階層資料
│   └── test/                       ← 37 個前端測試檔案
├── functions/                      ← Firebase Cloud Functions 後端
│   ├── index.js                    ← 所有 API 端點（1171+ 行）
│   ├── package.json                ← 後端依賴
│   └── test/                       ← 後端測試
│       └── transfer-api.test.js
├── public/
│   ├── fonts/NotoSansTC-Regular.ttf ← PDF 中文字體
│   ├── bqlogo.png                  ← 教會 Logo
│   └── logo.png                    ← 應用程式 Logo
├── bqgracechurchmainpage/          ← 教會主頁靜態網站
├── firebase.json                   ← Firebase 部署配置
├── .firebaserc                     ← Firebase 專案與目標對應
├── firestore.rules                 ← Firestore 安全規則
├── firestore.indexes.json          ← Firestore 索引（目前空）
├── vite.config.js                  ← Vite 建置配置
├── tailwind.config.js              ← Tailwind CSS 自訂色彩系統
├── vitest.config.js                ← Vitest 測試配置
└── package.json                    ← 根依賴與 npm scripts
```

---

## 2. 開發環境設定

### 2.1 環境需求

- **Node.js v22**（package.json engines 要求）
- **Firebase CLI**：`npm install -g firebase-tools`（專案內含 13.11.2）
- **npm**（隨 Node.js 安裝）

### 2.2 環境變數

建立 `.env.local`（已被 .gitignore 忽略）：

```bash
# Firebase 客戶端配置（VITE_ 前綴暴露給前端）
VITE_API_KEY=your-api-key
VITE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_PROJECT_ID=your-project-id
VITE_STORAGE_BUCKET=your-project.appspot.com
VITE_MESSAGING_SENDER_ID=123456789
VITE_APP_ID=1:123:web:abc

# Gmail API（Firebase Functions 參數，用於 Email 通知）
GMAIL_CLIENT_ID=your-gmail-client-id
GMAIL_CLIENT_SECRET=your-gmail-client-secret
GMAIL_REFRESH_TOKEN=your-gmail-refresh-token
GMAIL_SENDER=sender@gmail.com
```

### 2.3 啟動指令

```bash
npm install                    # 安裝根目錄依賴
cd functions && npm install    # 安裝 Functions 依賴
npm run dev                    # 同時啟動前端 + Functions 模擬器
npm run dev:client             # 只啟動前端（port 5173）
npm run emulate:functions      # 只啟動 Functions 模擬器
```

### 2.4 Emulator 連接埠

| 服務 | 連接埠 |
|------|--------|
| Auth | 9099 |
| Functions | 5001 |
| Firestore | 8080 |
| Hosting | 5002 |
| Emulator UI | 4000 |

### 2.5 Vite 代理

前端開發伺服器 (5173) 將 `/api` 請求代理到 `http://127.0.0.1:5007`（Functions 模擬器）。

開發模式下 `firebaseConfig.js` 自動連接 Emulator（Auth:9099、Firestore:8080、Functions:5001）。

---

## 3. 前端架構

詳細的前端元件說明、狀態管理、權限控制、API 呼叫模式，請參考：
→ [frontend-architecture.md](frontend-architecture.md)

**摘要：**

### 3.1 路由結構

| 路徑 | 元件 | 說明 |
|------|------|------|
| `/` | Redirect → `/purchase` | 預設導向採購板 |
| `/purchase` | `PurchaseRequestBoard` | 採購需求主看板 |
| `/tithing` | `TithingTaskList` | 奉獻計算任務列表 |
| `/tithing/:taskId` | `TithingTaskDetail` | 單一奉獻任務詳情 |

所有頁面元件使用 `React.lazy()` 搭配 `Suspense` 進行代碼分割。

### 3.2 Context 狀態管理

**AuthContext** 提供：`currentUser`、`userProfile`、`userRoles`、`isReimburser`、`loading`
及函式：`login()`、`signUp()`、`signInWithGoogle()`、`logout()`、`updateUserProfile()`、`updateUserPreferences()`

**ThemeContext** 提供：`theme`、`isDark`、`isLight`、`toggleTheme()`、`setTheme()`

### 3.3 採購需求狀態流轉

```
pending（待處理）
  ├── → purchased（已採購）：填寫金額、日期、備註
  │       └── → pending（退回待處理）：僅採購者可退回
  └── → 刪除：僅建立者可刪除
```

### 3.4 角色權限矩陣

| 操作 | 一般使用者 | reimbursementContact | finance_staff | treasurer | admin |
|------|-----------|---------------------|--------------|-----------|-------|
| 建立採購需求 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 編輯自己的需求 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 刪除自己的需求 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 轉移報帳負責人 | ✗ | ✓（僅當前負責人） | ✗ | ✗ | ✗ |
| 查看奉獻任務 | ✗ | ✗ | ✓ | ✓ | ✓ |
| 建立奉獻任務 | ✗ | ✗ | ✓ | ✓ | ✗ |
| 完成奉獻任務 | ✗ | ✗ | ✓ | ✓ | ✗ |

---

## 4. 後端 API 完整參考

詳細的每個端點的請求/回應格式、錯誤碼、範例，請參考：
→ [backend-api-reference.md](backend-api-reference.md)

**端點概覽：**

| 方法 | 路徑 | 說明 | 需要角色 |
|------|------|------|---------|
| GET | `/api/health` | 健康檢查 | 無 |
| GET | `/api/users` | 取得所有使用者 | 已驗證 |
| GET | `/api/users/reimbursement-contacts` | 取得報帳聯絡人 | 已驗證 |
| PUT | `/api/user/preferences` | 更新使用者偏好 | 已驗證 + approved |
| POST | `/api/requirements` | 建立採購需求 | 已驗證 |
| GET | `/api/requirements` | 取得所有採購需求 | 已驗證 |
| PUT | `/api/requirements/:id` | 更新採購需求 | 已驗證 |
| DELETE | `/api/requirements/:id` | 刪除採購需求 | 已驗證（僅建立者）|
| PUT | `/api/requirements/:id/transfer` | 轉移報帳負責人 | 已驗證（僅當前負責人）|
| POST | `/api/requirements/:reqId/comments` | 新增留言 | 已驗證 |
| DELETE | `/api/requirements/:reqId/comments/:commentId` | 刪除留言 | 已驗證（僅留言者）|
| GET | `/api/tithe-tasks` | 取得奉獻任務 | finance_staff / treasurer |
| POST | `/api/tithe-tasks` | 建立奉獻任務 | finance_staff / treasurer |
| GET | `/api/finance-staff` | 取得財務人員 | finance_staff / treasurer |

**Callable Functions：** `getUserDisplayNameCallable`、`completeTithingTask`
**Triggers：** `createuserprofile`（新使用者註冊時自動建立 Firestore 文件）

---

## 5. Firestore 資料結構

詳細的欄位定義與安全規則，請參考：
→ [database-structure.md](database-structure.md)

**Collections 概覽：**

```
Firestore
├── users/{uid}                    ← 使用者資料、角色、偏好
├── requirements/{id}              ← 採購需求
│   └── comments/{commentId}       ← 留言子集合
└── tithe/{taskId}                 ← 奉獻計算任務
    └── dedications/{dedicationId} ← 各項奉獻記錄
```

---

## 6. 測試指南

```bash
npm test              # 執行所有前端測試（單次）
npm run test:watch    # 監視模式
npm run test:ui       # 開啟 Vitest UI
cd functions && npm test  # 執行後端測試
```

- **前端測試**：Vitest + jsdom + React Testing Library（37 個測試檔案於 `client/test/`）
- **後端測試**：Vitest + Supertest（`functions/test/transfer-api.test.js`）
- **路徑別名**：`@` → `/client`

---

## 7. 建置與部署

```bash
npm run build              # 建置前端（輸出到 dist/client/）
npm run deploy:hosting     # 建置 + 部署到 Firebase Hosting
```

### Hosting 目標對應

| 目標名稱 | 網站 | 內容來源 |
|----------|------|---------|
| bqpurchase | bqpurchase | `dist/client/`（採購板+奉獻系統）|
| bqgracechurch | bqgracechurch | `bqgracechurchmainpage/`（教會主頁）|
| bqgracechurching | bqgracechurching | `dist/client/`（同採購板）|

Hosting 設定：`/api/**` 轉導至 Cloud Function `api`，其餘路徑轉導至 `/index.html`（SPA）。

---

## 8. 常見維護任務 SOP

詳細的新增 API、新增頁面、修改規則、除錯指南，請參考：
→ [maintenance-sop.md](maintenance-sop.md)

---

## 快速導覽

根據你的需求，參考對應的詳細文件：

| 需求 | 參考文件 |
|------|---------|
| 理解前端元件、狀態管理、權限邏輯 | [frontend-architecture.md](frontend-architecture.md) |
| 查詢 API 端點的請求/回應格式 | [backend-api-reference.md](backend-api-reference.md) |
| 了解資料庫結構與安全規則 | [database-structure.md](database-structure.md) |
| 新增功能或維護系統 | [maintenance-sop.md](maintenance-sop.md) |
