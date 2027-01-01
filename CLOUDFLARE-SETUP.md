# 學習網站搬到 Cloudflare（Google 帳號登入）設定步驟

> **2026-11-05 改網址**：主網址改成 **https://bmlearn.pages.dev**（Pages 專案 `bmlearn`），步驟見最後「七、改成 bmlearn.pages.dev」。
> 下面一～六節寫的是第一次設定（當時專案叫 `learn`、網址 learn-6td.pages.dev），之後看到 `learn` 就換成 `bmlearn`。

2026-11-04 公司電腦規劃（使用者選「B：Cloudflare Access ＋ Google 帳號登入」）。做法和股票網站一樣（Cloudflare Pages ＋ Access），
但學習網站**和股票網站完全分開**（不同的 Pages 專案、不同的 Access 應用程式）。

- 網站：6 個 repo 由這個 repo 的 GitHub Actions「部署到 Cloudflare Pages」（`.github/workflows/cloudflare-pages.yml`）合成一個網站，
  部署到 Cloudflare Pages 專案 `learn`（網址 `https://learn.pages.dev` 或 `learn-xxx.pages.dev`，以 Cloudflare 給的為準）。
  路徑和現在一樣：`/`、`/english-quiz/`、`/vocab-king/`、`/daily_life_listening/`、`/nat-geo-reading/`、`/exam-bank/`。
  子站寫死的 `https://jenlin2002.github.io/` 在部署時自動改成 `/`（repo 不用改）。
  段考題庫超過 25 MB 的檔（聽力 zip、社會 PDF）不能放 Cloudflare，部署時自動改成轉到 GitHub 原始檔（repo 要維持 Public）。
- 什麼時候更新：這個 repo push 時、手動 Run workflow、每 15 分鐘檢查一次子站有沒有新 commit（有才部署）。
- 登入：Cloudflare Access，只用 Google 帳號；BRANDEN、MELISSA 用自己的 Google 帳號，家長用自己的 Gmail。
- 身分：`functions/api/me.js` 驗證 Access 的登入憑證，用 `USER_MAP` 把 email 對照成 BRANDEN／MELISSA／PARENT；
  `points.js` 打開頁面時問 `/api/me`，自動設定登入者，不再出現「你是誰？」關卡。
- 點數：
  - 第一階段（不用改 Apps Script）：每台裝置第一次只問一次自己的 PIN（名字已經自動選好），之後照舊。
  - 第二階段（家裡電腦改 Code.gs 後）：`/api/points` 代轉，連 PIN 都不用。
- 在 jenlin2002.github.io 舊網址一切照舊（選名字＋PIN），所以搬家過程中不會壞。

**密碼、金鑰都由使用者自己在後台輸入，不寫進 repo。**

## 一、Google 登入用的 OAuth 用戶端（Google Cloud，做一次）

1. 先到 Cloudflare 後台 → **Zero Trust**（第一次要選 Free 方案；股票網站已經開過，就用同一個團隊）→ Settings → Custom Pages／General，
   記下「團隊網域」`<團隊>.cloudflareaccess.com`。
2. https://console.cloud.google.com → 建立專案（例如「learn-login」）。
3. APIs & Services → **OAuth consent screen**：User type 選 External，App name 填「成長學習館」，
   Test users 加入家長、BRANDEN、MELISSA 的 Gmail（或按 Publish app 發布）。
4. APIs & Services → **Credentials → Create credentials → OAuth client ID** → Web application：
   - Authorized JavaScript origins：`https://<團隊>.cloudflareaccess.com`
   - Authorized redirect URIs：`https://<團隊>.cloudflareaccess.com/cdn-cgi/access/callback`
   - 建立後記下 Client ID、Client secret。
5. Cloudflare Zero Trust → Settings → **Authentication → Login methods → Add new → Google**，貼上 Client ID、Client secret → Save → Test。

## 二、讓 GitHub Actions 能部署（做一次）

1. Cloudflare 後台 → My Profile → **API Tokens → Create Token** → Custom token：權限 **Account → Cloudflare Pages → Edit** → 建立，複製 token。
2. Cloudflare 後台首頁右側複製 **Account ID**。
3. GitHub → `jenlin2002.github.io` repo → Settings → Secrets and variables → Actions → New repository secret：
   `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`。
4. Actions 分頁 →「部署到 Cloudflare Pages」→ **Run workflow**。第一次段考題庫檔案多，要跑十幾分鐘。
   跑完到 Cloudflare 後台 → Workers & Pages → `learn` 看網址（下面用 `<網址>` 代表，例如 learn-abc.pages.dev）。

## 三、Access 登入保護（做一次）

1. Zero Trust → Access → **Applications → Add an application → Self-hosted**：
   - 名稱「成長學習館」；Session Duration **1 month**
   - Domain：`<網址>`；再加一筆 `*.<網址>`（每次部署的預覽網址）
   - Login methods：只勾 **Google**，打開 Instant Auth（直接跳 Google 登入）
   - Policy：Action **Allow**，Include → **Emails**：家長、BRANDEN、MELISSA 的 Gmail
   - 存好後，在這個應用程式的 Overview 複製 **Application Audience (AUD) Tag**。
2. 另外新增一個 Self-hosted 應用程式「學習 App 圖示」（讓手機加入主畫面抓得到圖示）：
   Domain `<網址>`，Path `app/icon-*`；再加 Path `app/apple-touch-icon.png`、`app/manifest.webmanifest`；Policy Action **Bypass**，Include **Everyone**。
   （`app/install-qr.png` 的 QR Code 還是舊網址，換新網址後要重做。）
3. Cloudflare 後台 → Workers & Pages → `learn` → Settings → **Variables and Secrets**（Production）新增：
   - `ACCESS_TEAM` = `<團隊>.cloudflareaccess.com`
   - `ACCESS_AUD` = 上面複製的 AUD Tag（新版後台常找不到：先只設 `ACCESS_TEAM`、`USER_MAP`，部署、用 Google 登入後開 `<網址>/api/aud`，畫面上的 `aud` 就是，再填進 `ACCESS_AUD`、重新部署）
   - `USER_MAP` = `孩子1的gmail=BRANDEN,孩子2的gmail=MELISSA,家長的gmail=PARENT`（用 Secret 類型，email 不放 repo）
4. 再 Run workflow 一次（改了變數要重新部署才生效）。

## 四、測試

1. 無痕視窗開 `<網址>`：要先跳 Google 登入；用 BRANDEN 的 Google 帳號登入。
2. 開 `<網址>/api/me`：要看到 `{"name":"BRANDEN",...}`。看到 `unknown-user` 是 USER_MAP 沒對到這個 email；`no-access` 是 ACCESS_TEAM／ACCESS_AUD 沒設好。
3. 回首頁：不會出現「你是誰？」，第一次會問 BRANDEN 的 PIN（第一階段）。做一份測驗，確認存摺有加點。
4. 單字區的學習進度、段考題庫、美式生活館、圖解單字、國家地理閱讀都點一遍。
5. 點數存摺的「登出」會連 Google 登入一起登出（`/cdn-cgi/access/logout`），換人重新登入。
   注意：同一個瀏覽器同時只能有一個人登入；兩個孩子共用一台電腦時，用完要按登出，或各用不同的瀏覽器設定檔。

## 五、都正常後

- 把孩子手機／平板上的書籤、主畫面 App 換成新網址（App：`<網址>/app/`）。
- 舊網址：各 repo Settings → Pages 可以關掉 GitHub Pages（關了之後只剩 Cloudflare 網址，才真的有登入保護）。
  repo 先維持 **Public**（段考題庫的大檔要從 GitHub 原始檔下載；Actions 也免費）。要改 Private 的話：
  大檔要改放別處（例如 Cloudflare R2），並在這個 repo 加 Secret `REPOS_TOKEN`（可讀 6 個 repo 的 GitHub token）。

## 六、第二階段：連 PIN 都不用（家裡電腦，english-quiz-plan 的 Code.gs）

1. 自己想一串長的隨機密語（不要告訴任何人、不要寫進 repo）。
2. Apps Script 編輯器 → 專案設定 → **指令碼屬性** 新增 `CF_SECRET` = 這串密語。
3. Code.gs 加上下面的函式，並在「檢查 token」的地方加一條：`cfUser_(p)` 等於該名字、或等於 `PARENT`（家長管理、看孩子存摺）就當成驗證通過：
   ```js
   // Cloudflare /api/points 代轉的請求：cfsecret 對了，cfuser 就是 Cloudflare Access 驗證過的登入者
   function cfUser_(p) {
     var s = PropertiesService.getScriptProperties().getProperty('CF_SECRET');
     return (s && p.cfsecret === s) ? String(p.cfuser || '').toUpperCase() : '';
   }
   ```
   `/api/points` 送來的請求一律 `token=cf`，孩子只能查／動自己的存摺（Cloudflare 那邊已經擋住改別人名字），PARENT 可以看兩個孩子。
4. 部署新版本（網址不變）。
5. Cloudflare `learn` → Variables and Secrets 新增 `POINTS_URL`（Apps Script /exec 網址）、`POINTS_SECRET`（同一串密語，Secret 類型）→ Run workflow。
   之後 `/api/me` 會回 `proxy:true`，points.js 自動改走 `/api/points`，不再問 PIN。

## 七、改成 bmlearn.pages.dev（2026-11-05，使用者要好打的網址）

程式這邊已改好：部署目標改成 Pages 專案 `bmlearn`；舊的 `learn` 專案（learn-6td.pages.dev）每次 push／手動部署時換成「轉到新網址同一路徑」；
舊網址 jenlin2002.github.io 改由 `gh-redirect/`（workflow「舊網址轉到新網站」）發布轉址頁；新 QR Code 在 `app/install.html`、`app/install-qr.png`。

**順序很重要：先做 1（Access 先擋住新網址），再 Push，否則新網站剛建好的幾分鐘沒有登入保護。**

1. Zero Trust → Access → Applications →「成長學習館」→ Edit → Public hostnames（Domain）**新增兩筆**：`bmlearn.pages.dev`、`*.bmlearn.pages.dev`（learn-6td 那兩筆先留著）→ Save。
   AUD Tag 不變，所以 `ACCESS_AUD` 用同一個值。有做「學習 App 圖示」Bypass 應用程式的話，也加上 `bmlearn.pages.dev` 的同樣路徑。
2. GitHub Desktop → jenlin2002.github.io → Push。Actions 會自動跑「部署到 Cloudflare Pages」，第一次會建立 `bmlearn` 專案（約 10 分鐘）。
   跑完到 Cloudflare → Workers & Pages → `bmlearn`，確認網址是 `bmlearn.pages.dev`（如果被加了尾碼，例如 bmlearn-xxx.pages.dev，告訴 Claude 改程式和 QR Code）。
3. `bmlearn` → Settings → Variables and Secrets（Production）新增，值和 `learn` 專案一樣（自己輸入／複製）：
   `ACCESS_TEAM`（Text）、`ACCESS_AUD`（Text）、`USER_MAP`（Secret，重新打一次 email=名字）；第二階段做了的話再加 `POINTS_URL`、`POINTS_SECRET`。
4. GitHub → Actions →「部署到 Cloudflare Pages」→ Run workflow（變數要重新部署才生效）。
   2026-11-05 實際遇到：畫面上 `ACCESS_AUD` 看起來對，但 `/api/aud` 一直 `set:false`（名稱可能藏了空格或全形字）；刪掉那一列、名稱和值都用**貼上**重建，再 Run workflow 就好了。`/api/aud` 的 `set` 就是用來查這個的。
5. 測試：新的無痕視窗開 `https://bmlearn.pages.dev/api/me` → 看到 `"name":"PARENT"`；再開首頁、做一份測驗。
   開 `https://learn-6td.pages.dev/english-quiz/` → 應該自動跳到 `https://bmlearn.pages.dev/english-quiz/`。
6. 舊網址 jenlin2002.github.io 轉過去（5 確認沒問題後再做）：
   - jenlin2002.github.io repo → Settings → Pages → Build and deployment → Source 選「**GitHub Actions**」→ Actions →「舊網址轉到新網站」→ Run workflow。
   - english-quiz、daily_life_listening、vocab-king、nat-geo-reading、exam-bank 五個 repo：Settings → Pages → Branch 選「**None**」→ Save（關掉子站的 GitHub Pages）。
   - 測試：開 `https://jenlin2002.github.io/english-quiz/` → 會跳到 `https://bmlearn.pages.dev/english-quiz/`。
   - repo 維持 Public（Cloudflare 部署要讀、段考題庫大檔從 GitHub 原始檔下載）。
7. iPad／手機：刪掉主畫面舊的「B&M 學習」圖示 → 印出或打開 `app/install.html`（QR Code 指向 `https://bmlearn.pages.dev/app/`）→ 用相機掃 → Google 登入 → 加入主畫面。
8. 過幾週確定沒人用舊 Cloudflare 網址後：Cloudflare 刪掉 `learn` 專案、Access 刪掉 learn-6td 兩筆網址，workflow 裡 `OLD_PROJECT` 那行和「舊網址轉址」步驟一起刪。
## 八、子站改 Private（2026-11-05 規劃，先做 exam-bank）

為什麼：Public repo 任何人不用登入就能從 GitHub 下載檔案；exam-bank 的 `PDF-RAW-DATA/` 有出版社聽力 zip、社會 PDF（版權）。
程式已改好：大檔（>24 MB）的 `_redirects` 改轉到 `/api/big`（`functions/api/big.js`）；有 Cloudflare 變數 `REPOS_TOKEN` 時從 GitHub API 讀（Private 也行、只給登入的人），沒有時照舊轉 GitHub 原始檔。

1. 產生金鑰：GitHub 右上頭像 → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token
   - Token name：`bmlearn-deploy`；Expiration：選最長（到期前要重做一把、兩個地方重貼）
   - Repository access：**Only select repositories** → 勾 english-quiz、daily_life_listening、vocab-king、nat-geo-reading、exam-bank（**不要勾 stock、stock-dashboard**）
   - Permissions → Repository permissions → **Contents：Read-only**（Metadata 會自動 Read-only）→ Generate token → 複製（只顯示一次）
2. 貼到兩個地方（同一把）：
   - GitHub → jenlin2002.github.io → Settings → Secrets and variables → Actions → New repository secret：`REPOS_TOKEN`
   - Cloudflare → Workers & Pages → bmlearn → Settings → Variables and Secrets → Add：類型 **Secret**、名稱 `REPOS_TOKEN`（名稱用貼上的）
3. Run workflow「部署到 Cloudflare Pages」→ 測試段考題庫的大檔（聽力 zip、社會 PDF）打得開。
4. exam-bank → Settings → General → 最下面 Danger Zone → **Change visibility → Make private**。
5. 再 Run workflow 一次 → 網站、段考題庫、大檔都再測一次。其他 4 個子站之後同樣做第 4、5 步。

**2026-11-06 進度：exam-bank 已改 Private ✅**（GitHub 頁面、原始檔對外都 404；部署 #28 成功；bmlearn 上段考題庫頁面、聽力 zip、社會 PDF 經 `/api/big` 都 200，大小正確）。
- 遇到的問題：workflow 的 `actions/checkout` 預設把 GITHUB_TOKEN 留在 git 設定，git 讀子站時優先用它（只能讀首頁 repo）→ Private 子站「Repository not found」。已加 `persist-credentials: false`。
- 「準備」步驟會印出 `REPOS_TOKEN` 對 5 個子站的 GitHub 回應碼（200＝讀得到、401＝金鑰無效、404＝金鑰沒勾這個 repo），出問題先看這裡。

## 九、寫作園地的 AI 老師建議（2026-11-21，Cloudflare Workers AI，免費額度）

寫作園地的「🔍 檢查我的作文」會呼叫 `/api/write-check`（`functions/api/write-check.js`）：文法拼字用 LanguageTool（免費、不用設定），**AI 老師建議要在 Cloudflare 開一個 Workers AI 綁定**（沒開時頁面顯示「AI 建議還沒啟用」，其他功能照常）。
1. Cloudflare → Workers & Pages → **bmlearn** → **Settings** → **Bindings** → **Add** → 選 **Workers AI**。
2. Variable name 填 **`AI`**（大寫，一定要一樣）→ Save。
3. 回 GitHub 的 Actions 按一次 Run workflow（重新部署，綁定才會生效）。
4. 測試：登入網站 → 寫作園地 Unit 1 → 第 ⑤ 步寫幾句 → 按「🔍 檢查我的作文」，下面出現「🌟」開頭的 AI 建議就成功了。
- 費用：Workers AI 每天有免費額度（以 Cloudflare 官網公告為準），兩個孩子一天寫幾篇用不完；網頁每篇每天最多檢查 10 次。超過免費額度時只是當天 AI 沒回應，不會自動扣錢（除非你另外升級成付費方案）。
- 只有登入的人（USER_MAP 裡的帳號）能用；作文只送到 Cloudflare 和 LanguageTool 檢查，Cloudflare 表示 Workers AI 不會拿客戶資料訓練模型。
- 想換模型：Variables 加 `AI_MODEL`（例如 `@cf/meta/llama-3.1-8b-instruct`），預設用 `@cf/meta/llama-3.3-70b-instruct-fp8-fast`。
## 十、段考題庫數學的「🤖 AI 看過程」（2026-12-07，同一個 Workers AI 綁定）

數學考卷每題的「✏️ 寫算式」手寫區，交卷後可以按「🤖 AI 看過程」，會呼叫 `/api/work-check`（`functions/api/work-check.js`），用 Workers AI 的看圖模型讀手寫算式、指出第一個錯的步驟。
- **不用另外設定**：第九節的 `AI` 綁定已經開好就能用；沒開時頁面顯示「AI 批改還沒啟用」。
- 依序試這幾個模型：`@cf/meta/llama-4-scout-17b-16e-instruct`、`@cf/mistralai/mistral-small-3.1-24b-instruct`、`@cf/google/gemma-3-12b-it`、`@cf/meta/llama-3.2-11b-vision-instruct`。想指定先用哪個：Variables 加 `VISION_MODEL`。
- AI 意見只給孩子參考，不影響計分和點數。只有登入的人能用。

### 加上 Google Gemini 當備援（免費方案；使用者 2026-12-07 決定「先用 Workers AI，之後再用 Gemini」）
先用上面的 Workers AI；Workers AI 今天額度用完或都失敗時，有設 `GEMINI_API_KEY` 就改用 Gemini。沒設就只用 Workers AI。之後若覺得 Gemini 比較準，可以再把順序對調。
1. 用自己的 Google 帳號開 https://aistudio.google.com/apikey → 用現有的金鑰，或按「建立 API 金鑰」。
   - **確認那個金鑰的專案是「免費（Free）」方案**：AI Studio 的金鑰列表會顯示方案；若專案已綁定帳單（Paid／Tier 1），用量會收費。建議學習網站用一個沒綁帳單的專案、另建一把金鑰，和其他用途分開。
2. Cloudflare → Workers & Pages → **bmlearn** → **Settings** → **Variables and Secrets** → **Add** → Type 選 **Secret**，名稱 **`GEMINI_API_KEY`**，值貼金鑰 → Save。（金鑰只貼在這裡，不放 repo、不貼給 Claude。）
3. 回 GitHub 的 Actions 按一次 Run workflow（重新部署才生效）。
4. 測試：孩子帳號做一份數學考卷、寫算式、交卷 → 按「🤖 AI 看過程」，結果最下面括號顯示「Gemini …」就是 Gemini 批改的；顯示 `meta/…` 等就是 Workers AI 備援。
- 想換 Gemini 模型：Variables 加 `GEMINI_MODEL`（預設 `gemini-flash-latest`，失敗再試 `gemini-3.6-flash`、`gemini-3.5-flash-lite`）。
- 隱私：Google 免費方案的條款寫明送進去的內容可能被用來改進 Google 產品、可能有人工審查（付費方案不會）。送出的只有手寫算式圖片和題目，沒有姓名。

### 贏家習作練習：辨識整理、請 AI 看算式、問 AI（/api/check-work、/api/ask-math，2026-12-13）
- 和上面「AI 看過程」同一套：先 Workers AI（綁定 `AI`），沒開或失敗再用 Gemini（`GEMINI_API_KEY`），程式在 `functions/_ai.js`。**不用另外設定**，兩個有一個就能用；兩個都沒有時頁面顯示「網站還沒設定 AI」。

### 贏家習作的批改、提示、追問：免費 AI 失敗時用 Claude（2027-01-01，付費）
「🤖 批改我的算式」「給我提示／舉個例子／還是不懂」「💬 追問」先用上面免費的 Workers AI、Gemini，都失敗才用 Claude（扣儲值）。「辨識整理」會在背景自動送，照舊只用免費的。
1. 家長到 https://platform.claude.com 登入 Claude Console（和 claude.ai 是分開的帳務）→ Billing 儲值，並設每月花費上限、關掉自動儲值。
2. API keys → Create key（名稱例如 bmlearn）→ 複製。
3. Cloudflare → Workers & Pages → **bmlearn** → **Settings** → **Variables and Secrets** → **Add** → Type 選 **Secret**，名稱 **`ANTHROPIC_API_KEY`**，值貼金鑰 → Save。（金鑰只貼在這裡，不放 repo、不貼在對話裡。）
4. GitHub Actions 按一次 Run workflow（重新部署才生效）。
5. 測試：按「批改我的算式」，回答最下面寫「由免費 AI」＝沒有花錢；免費的都失敗時才會寫「由 Claude 回答」。
- 預設模型 `claude-opus-5-6`（每百萬 token 輸入 4 美元、輸出 20 美元；估計批改一題約 0.02～0.05 美元，實際看 Console 的用量）。想省錢：Variables 加 `CLAUDE_MODEL` = `claude-sonnet-5-6`（單價一半）。
- 每台裝置每天最多批改 40 次、提示 40 次。送出的只有題目、答案和手寫圖片，沒有姓名。Claude Opus 5.6 的資料會保留 30 天。

### 國文手寫練習：AI 認字（/api/char-check，2026-12-09）
- textbook-review 的「✍️ 手寫練習」國字題，按對答案時送手寫圖來認字。用同一把 Secret `GEMINI_API_KEY`，不用另外設定。
- 順序：Gemini 輕量模型（gemini-flash-lite-latest → gemini-2.5-flash-lite → gemini-2.5-flash，各模型免費額度分開，429 換下一個）→ Workers AI 備援。可選 Variables `GEMINI_CHAR_MODEL` 指定先用的模型。
- 不把正確答案給 AI，只請它照樣認字；比對在頁面做。只有登入的人能用。
