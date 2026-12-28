# Portfolio Frontend

這個專案是個人作品集與履歷網站的前端，使用 Angular 21 Standalone Components 建立，負責展示履歷與作品內容，並提供受保護的後台管理頁面。

## 目前技術棧

- Angular 21
- Standalone Components
- TypeScript
- RxJS
- Angular Router + HttpClient
- HttpOnly cookie JWT auth flow through backend API
- Quill rich-text editor (`ngx-quill`)

## 專案結構

```text
portfolio-frontend/
├── src/                                     # Angular 應用程式來源碼
│   ├── app/                                 # 應用程式根層
│   │   ├── components/                      # 共用 UI 元件
│   │   │   └── toast/                       # Toast 通知組件
│   │   │       └── toast.component.ts       # 顯示成功/錯誤通知
│   │   ├── guards/                          # 路由守衛
│   │   │   ├── auth.guard.ts                # 檢查是否已登入並保護 admin 路由
│   │   │   └── unsaved-changes.guard.ts     # 離開編輯頁前確認未儲存的內容
│   │   ├── interceptors/                    # HTTP 攔截器
│   │   │   └── auth.interceptor.ts          # 帶 credentials 並附加 CSRF header
│   │   ├── models/                          # API / 資料結構型別
│   │   │   ├── api.interface.ts             # API 回應通用型別
│   │   │   ├── article.interface.ts         # 文章資料介面
│   │   │   ├── auth.interface.ts            # 登入使用者型別
│   │   │   ├── permission.interface.ts      # 權限型別
│   │   │   ├── resume.interface.ts          # 履歷資料型別
│   │   │   ├── role.interface.ts            # 角色型別
│   │   │   └── user.interface.ts            # 使用者型別
│   │   ├── pages/                           # 各頁面元件
│   │   │   ├── admin/                       # 後台管理頁
│   │   │   │   ├── admin/                   # 管理 shell / 側邊導航
│   │   │   │   │   ├── admin.ts             # 後台主容器元件
│   │   │   │   │   ├── admin.html           # 後台版型
│   │   │   │   │   └── admin.css            # 後台樣式
│   │   │   │   ├── articles/                # 文章管理列表
│   │   │   │   ├── article-detail/          # 文章新增與編輯頁
│   │   │   │   ├── permissions/             # 權限管理頁
│   │   │   │   ├── resume-edit/             # 履歷編輯頁
│   │   │   │   ├── roles/                   # 角色管理頁
│   │   │   │   └── users/                   # 使用者管理頁
│   │   │   ├── home/                        # 首頁
│   │   │   ├── articles/                    # 文章列表頁
│   │   │   ├── article-detail/              # 公開文章詳細頁
│   │   │   │   ├── article-detail.ts
│   │   │   │   ├── article-detail.html
│   │   │   │   ├── article-detail.css
│   │   │   │   └── article-detail.spec.ts
│   │   │   ├── login/                       # 管理員登入頁
│   │   │   │   ├── login.ts                 # 登入邏輯
│   │   │   │   ├── login.html               # 登入表單
│   │   │   │   └── login.css                # 登入頁樣式
│   │   │   ├── not-found/                   # 找不到頁面（404）
│   │   │   └── resume/                      # 履歷展示頁
│   │   │       ├── resume-lang.ts           # 兩種版型共用的語言切換（以網址為準）
│   │   │       ├── resume-interactive/      # 互動式履歷版型
│   │   │       └── resume-formal/           # 正式履歷版型
│   │   ├── services/                        # API 服務層
│   │   │   ├── articles.service.ts          # 文章資料 API
│   │   │   ├── auth.service.ts              # 登入 / logout / HttpOnly cookie 驗證
│   │   │   ├── permission.service.ts        # 權限資料 API
│   │   │   ├── resume.service.ts            # 履歷 API
│   │   │   ├── role.service.ts              # 角色 API
│   │   │   ├── theme.service.ts             # 前後台共用的亮暗主題
│   │   │   ├── toast.service.ts             # 全域通知服務
│   │   │   ├── upload.service.ts            # 文章圖片上傳 API
│   │   │   └── user.service.ts              # 使用者 API
│   │   ├── app.config.ts                    # Router / HTTP / provider 設定
│   │   ├── app.routes.ts                    # 路由配置
│   │   ├── app.ts                           # App root component
│   │   ├── app.html                         # Root layout 與全域導覽
│   │   ├── app.css                          # 全域樣式
│   │   └── app.spec.ts                      # 基本 app 測試
│   ├── environments/                        # 環境變數設定
│   │   ├── environment.development.ts       # 本機 API base URL
│   │   └── environment.ts                   # 正式 / 預設 API base URL
│   ├── index.html                           # Angular HTML entry
│   ├── main.ts                              # 啟動 entry point
│   └── styles.css                           # 全域 shared style
├── functions/                               # Cloudflare Pages Functions（部署時自動啟用）
│   ├── articles/[slug].js                   # 分享文章時注入該篇標題、摘要與封面；文章不存在時回傳 404
│   └── sitemap.xml.js                       # 依已發布的文章產生 sitemap
├── public/                                  # 靜態資源（如 favicon、圖片、robots.txt 等）
├── angular.json                              # Angular 專案設定
├── package.json                              # 專案腳本與依賴
├── tsconfig.json                             # TypeScript 基本設定
├── tsconfig.app.json                         # App 編譯設定
├── tsconfig.spec.json                        # 測試編譯設定
├── README.md                                 # 專案說明文件
├── .gitignore                                # Git 忽略設定
└── ...
```

## 目前路由

- `/`：首頁，展示個人簡介與精選作品
- `/resume`：互動式履歷頁，`?lang=en` 為英文版
- `/resume-formal`：正式履歷頁，`?lang=en` 為英文版
- `/login`：後台登入頁
- `/logout`：登出並導回首頁
- `/articles`：公開文章與作品列表，支援類型、標籤、日期篩選與分頁
- `/articles/:slug`：公開文章詳細頁
- `/admin`：受保護管理頁面，預設導向 `/admin/resume`
  - `/admin/resume`
  - `/admin/users`
  - `/admin/roles`
  - `/admin/permissions`
  - `/admin/articles`
  - `/admin/articles/new`
  - `/admin/articles/:slug/edit`
- 其他網址：顯示「找不到頁面」

履歷與文章編輯頁有尚未儲存的內容時，離開前會先詢問。

## 本機開發

### 1. 安裝依賴

```bash
npm install
```

### 2. 啟動前端

請先確認後端已在本機啟動：

```bash
npm start
```

預設開發地址：

```text
http://localhost:4200/
```

### 3. 建置專案

```bash
npm run build
```

建置前會先執行測試，沒通過就不會建置。Cloudflare Pages 的 Build command 要設為 `npm run build`，自動部署才有這層保護；直接執行 `ng build` 會略過測試。

### 4. 執行測試

```bash
npm test
```

## 目前功能狀態

- [x] 首頁展示與精選作品區塊
- [x] 互動式與正式履歷頁
- [x] 管理者登入與 HttpOnly cookie 認證
- [x] `AuthInterceptor` 自動帶 credentials 與 CSRF header
- [x] `authGuard` 保護管理路由
- [x] 公開文章列表、詳細頁與管理文章頁
- [x] 使用者 / 角色 / 權限 CRUD 管理
- [x] 履歷內容編輯
- [x] 文章內容的 Quill 富文字編輯與公開 HTML 安全渲染
- [x] 文章封面、內文圖片與圖片集上傳
- [x] 亮暗主題切換
- [x] Toast 通知與頁面層級錯誤處理

HTTP interceptor 只處理一種錯誤：寫入請求回傳 `403 CSRF_FAILED` 時（例如在其他分頁重新登入後），會先向 `/api/auth/me` 取得新的 CSRF token 再重試一次。其餘 401、403、429 與各頁資料錯誤由 auth service 或頁面個別處理。JWT 不會保存於 `localStorage`；登入 cookie 由後端設定為 HttpOnly。前端從登入或 `/api/auth/me` 回應取得非敏感的 CSRF token，暫存於 `sessionStorage`，HTTP interceptor 再附加 `X-CSRF-Token`；同源情境也會讀取可讀取的 CSRF cookie 作為 fallback。

文章管理已整合 `UploadService` 與 `POST /api/upload`：封面、內文嵌入圖片及圖片集圖片會在儲存文章時上傳，並以 `multipart/form-data` 的 `image` 欄位傳送檔案；HTTP interceptor 會附加 cookie 與 CSRF header。圖片集 metadata 隨文章 payload 一併儲存。內文圖片可在編輯器下方填寫說明，會存成圖片的 `alt` 文字。

## 環境設定

- production API 使用 HTTPS；development 使用本機 `http://localhost:8787/api`
- 後端本機 `.dev.vars` 的 `ALLOWED_ORIGINS` 必須包含 `http://localhost:4200`，否則瀏覽器會因 CORS 拒絕 API 請求

