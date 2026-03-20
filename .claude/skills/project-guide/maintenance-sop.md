# 常見維護任務 SOP

---

## 1. 新增 API 端點

### 步驟

1. **開啟** `functions/index.js`
2. **新增路由**（在對應區塊）：

```javascript
// 範例：新增一個需要驗證 + 角色的端點
router.get('/new-endpoint', verifyFirebaseToken, verifyRole(['admin']), async (req, res) => {
  try {
    // 業務邏輯
    res.status(200).json({ data: result });
  } catch (error) {
    console.error('Error in /new-endpoint:', error);
    res.status(500).json({ message: '伺服器錯誤', code: 'INTERNAL_ERROR' });
  }
});
```

3. **遵循錯誤處理格式**：

```javascript
res.status(400).json({
  message: '使用者友善的繁體中文訊息',
  code: 'MACHINE_READABLE_CODE'
});
```

4. **測試**：使用 Firebase Emulator（`npm run emulate:functions`）

### 核對清單

- [ ] 需要驗證？加 `verifyFirebaseToken`
- [ ] 需要角色？加 `verifyRole([...roles])`
- [ ] 錯誤回應包含 `message`（中文）和 `code`
- [ ] CLAUDE.md 和 SKILL.md 端點列表已更新

---

## 2. 新增前端頁面

### 步驟

1. **建立元件**：在 `client/` 新增 `NewPage.jsx`

```jsx
import { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { useTheme } from './ThemeContext';
import axios from 'axios';

export default function NewPage() {
  const { currentUser, userProfile } = useAuth();
  const { theme } = useTheme();

  return (
    <div className="min-h-screen bg-cloud-white dark:bg-dark-background transition-theme">
      {/* 頁面內容 */}
    </div>
  );
}
```

2. **新增路由**：在 `App.jsx` 加入 lazy import 和 Route

```jsx
const NewPage = lazy(() => import('./NewPage'));

// 在 <Routes> 內
<Route path="/new-page" element={<NewPage />} />
```

3. **新增導覽連結**：在 `App.jsx` 的導覽列區塊加入 NavLink

### 核對清單

- [ ] 使用函式元件 + Hooks
- [ ] Tailwind CSS（含 `dark:` 前綴）
- [ ] 使用 `useAuth()` 取得身份驗證狀態
- [ ] API 請求包含三層錯誤處理
- [ ] lazy import + Suspense
- [ ] 導覽列連結已加入

---

## 3. 新增 Firestore Collection

### 步驟

1. **定義資料結構**：在 `database-structure.md` 記錄欄位
2. **新增安全規則**：編輯 `firestore.rules`

```javascript
match /newCollection/{docId} {
  allow read: if request.auth != null;
  allow write: if request.auth != null && request.auth.uid == resource.data.userId;
}
```

3. **部署規則**：

```bash
firebase deploy --only firestore:rules
```

4. **在後端建立 CRUD 端點**
5. **在前端串接 API 或使用 Firestore SDK 直接讀取**

### 核對清單

- [ ] 安全規則遵循最小權限原則
- [ ] 已考慮索引需求（複合查詢需要索引）
- [ ] 子集合的權限規則已設定
- [ ] 文件已更新

---

## 4. 修改使用者角色

### 目前角色類型

| 角色 | 用途 |
|------|------|
| `user` | 基本使用者（預設） |
| `admin` | 管理員（完整存取） |
| `finance_staff` | 財務人員（奉獻功能） |
| `treasurer` | 司庫（奉獻功能） |
| `reimbursementContact` | 報帳聯絡人 |

### 新增角色

1. **Firestore 規則**：在 `hasRole()` 相關的 match 區塊加入新角色
2. **後端**：在 `verifyRole()` 調用處加入新角色
3. **前端**：在 `AuthContext.jsx` 的角色相關邏輯加入判斷
4. **UI**：根據新角色顯示/隱藏功能

### 手動修改使用者角色（Firestore Console）

```
路徑：users/{uid}
欄位：roles（Array）
操作：新增或移除角色字串
```

---

## 5. Email 通知設定

### Gmail API 設定流程

1. 在 Google Cloud Console 建立 OAuth2 憑證
2. 取得 Client ID、Client Secret
3. 使用 OAuth Playground 取得 Refresh Token
4. 設定 Firebase Functions 參數：

```bash
firebase functions:secrets:set GMAIL_CLIENT_ID
firebase functions:secrets:set GMAIL_CLIENT_SECRET
firebase functions:secrets:set GMAIL_REFRESH_TOKEN
firebase functions:secrets:set GMAIL_SENDER
```

### 新增通知類型

1. 在 `functions/index.js` 新增通知函式（參考 `sendNewRequestNotification`）
2. 在 `users` Collection 新增偏好欄位（如 `wantsXxxNotification`）
3. 在 `PUT /api/user/preferences` 端點加入新欄位支援
4. 在 `ProfileMenu.jsx` 加入偏好切換開關

---

## 6. PDF 產生

### 修改採購轉帳傳票（pdfGenerator.js）

- **字體**：`/fonts/NotoSansTC-Regular.ttf`（必須載入才能顯示中文）
- **日期格式**：民國年（西元年 - 1911）
- **表格**：使用 `jspdf-autotable`
- **製表人名稱**：透過 `getUserDisplayNameCallable` 取得

### 修改奉獻報告（tithingPdfGenerator.js）

- **佈局**：雙欄（收入摘要 + 明細表）
- **日期轉換**：Firestore Timestamp → 格式化日期
- **自動計算**：各類別彙總金額

### 常見問題

| 問題 | 解法 |
|------|------|
| 中文亂碼 | 確認 NotoSansTC-Regular.ttf 載入成功 |
| PDF 空白 | 檢查 `doc.addFont()` 是否在 `doc.text()` 之前 |
| 表格溢出 | 調整 `columnStyles` 的 `cellWidth` |

---

## 7. 除錯指南

### 前端除錯

#### API 請求失敗

1. 開啟瀏覽器 DevTools → Network 標籤
2. 檢查請求 URL、Headers（Authorization）
3. 檢查回應的 `code` 欄位
4. 常見原因：
   - Token 過期 → 重新登入
   - 帳號未核准 → 檢查 Firestore `users/{uid}.status`
   - 角色不足 → 檢查 Firestore `users/{uid}.roles`

#### Firestore 即時同步不更新

1. 確認 `onSnapshot` 監聽是否正確設定
2. 確認 Firestore 安全規則允許讀取
3. 檢查 Emulator UI（localhost:4000）的 Firestore 資料

#### 深色模式樣式問題

1. 確認 `tailwind.config.js` 中 `darkMode: 'class'` 已設定
2. 確認 className 使用 `dark:` 前綴
3. 確認 `ThemeContext` 正確設定 `document.documentElement.classList`

### 後端除錯

#### Functions 模擬器啟動失敗

```bash
# 檢查 port 是否被佔用
lsof -i :5001
# 殺掉佔用的 process
kill -9 <PID>
# 重新啟動
npm run emulate:functions
```

#### Firestore 規則拒絕存取

1. 開啟 Emulator UI → Firestore → Rules Monitor
2. 檢查哪條規則拒絕了存取
3. 修改 `firestore.rules` 後自動熱更新

#### Email 通知未發送

1. 檢查 Functions 日誌：`firebase functions:log`
2. 確認 Gmail API 憑證有效
3. 確認收件者 `wantsNewRequestNotification === true`

---

## 8. 部署流程

### 部署前端（Firebase Hosting）

```bash
npm run deploy:hosting
# 等同於：npm run build && firebase deploy --only hosting:bqpurchase
```

### 部署後端（Cloud Functions）

```bash
firebase deploy --only functions
```

### 部署安全規則

```bash
firebase deploy --only firestore:rules
```

### 完整部署

```bash
firebase deploy
```

### 部署核對清單

- [ ] 本地測試通過（`npm test`）
- [ ] 建置成功（`npm run build`）
- [ ] 環境變數已設定（特別是 Gmail API）
- [ ] Firestore 安全規則已審查
- [ ] 部署目標正確（`.firebaserc` 設定）

---

## 9. 程式碼修改標示慣例

在進行核心邏輯修改時，使用以下註解標示：

```javascript
// --- ▼▼▼ 核心修改開始 ▼▼▼ ---
// 修改的程式碼...
// --- ▲▲▲ 核心修改結束 ▲▲▲ ---
```

這有助於 Code Review 時快速定位變更範圍。

---

## 10. 常見依賴更新

### 更新前端依賴

```bash
npm outdated           # 檢查過時的套件
npm update             # 更新 minor/patch 版本
```

### 更新後端依賴

```bash
cd functions
npm outdated
npm update
```

### 注意事項

- **firebase-admin** 和 **firebase-functions** 版本需配合使用
- **React Router** v7 使用 `react-router` 單一套件（非 `react-router-dom`）
- 只使用 `package.json` 已安裝的套件，不可引入新套件除非明確需求
