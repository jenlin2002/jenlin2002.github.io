# 網站首頁（jenlin2002.github.io）說明

## 登入改成 Cloudflare Access＋Google 帳號（2026-11-04 規劃，程式已做好、等使用者設定後台）

- **2026-11-04 晚上進度**：後台已設好——網址 `https://learn-6td.pages.dev`（Pages 專案 `learn`；2026-11-05 改成 `https://bmlearn.pages.dev`、專案 `bmlearn`，舊的只剩轉址）、Access 應用程式「成長學習館」（Google 登入、Policy「家人」3 個 Gmail）、Pages 變數 `ACCESS_TEAM`、`USER_MAP`、`ACCESS_AUD` 都已設；`/api/me` 用家長 Gmail 測試回 `PARENT` ✅。
  曾遇到 Access「Failed to fetch user/group information」：是 Cloudflare 裡 Google 的 App ID／Client secret 不對，重貼後 Test 通過（Google 用戶端密鑰最多 2 組，舊的已刪）。
- **2026-11-05 改網址成 bmlearn.pages.dev**（使用者：「1+2 都做，3 改成 bmlearn.pages.dev」）：workflow `PROJECT: bmlearn`、`SITE_URL`；舊 `learn` 專案在 push／手動部署時換成 `_redirects` 轉到新網址同一路徑（`OLD_PROJECT`）；
  舊網址 jenlin2002.github.io 由 `gh-redirect/`＋workflow「舊網址轉到新網站」（只手動執行，要先把 Pages Source 改成 GitHub Actions）發布轉址頁（index.html＝404.html，JS 轉到新網址同一路徑，sw.js 把舊 App 的 service worker 移除），5 個子站 repo 的 GitHub Pages 要關掉才會落到這個 404；
  QR Code `app/install-qr.png`／`install-qr.svg`、`app/install.html` 已改成 `https://bmlearn.pages.dev/app/`（用 opencv 解碼驗證過）。**後台步驟（先加 Access 網址再 Push）在 `CLOUDFLARE-SETUP.md` 第七節，使用者還沒做。**
- **2026-11-05 bmlearn.pages.dev 接通**：Access 加了 bmlearn 兩筆網址、bmlearn 三個變數設好（`ACCESS_AUD` 曾因名稱藏字元讀不到，刪掉貼上重建才好）；家長、BRANDEN、MELISSA 三個帳號都測試 OK（使用者回報「兩個都 OK 了」）。learn-6td 已變成轉址。
- **之後要做：5 個子站改 Private（2026-11-05 使用者同意，版權考量）**：GitHub 上 Public repo 任何人都能看到教材，exam-bank 有出版社考卷、聽力 zip、社會 PDF，風險最高。順序：①先完成舊網址轉址 ②使用者產生 `REPOS_TOKEN`（可讀 5 個 repo 的 fine-grained token）貼到首頁 repo Secrets、Claude 把 >24MB 大檔改放 Cloudflare R2（現在是 `_redirects` 轉 raw.githubusercontent.com，Private 後會失效）③確認部署正常再把 5 個子站改 Private。**首頁 repo 維持 Public**（GitHub Pages 轉址免費版需要 Public；部署 workflow 在這裡跑，Public 不耗 Actions 時數）；`stock`、`stock-dashboard` 不動。**2026-11-06：①②做完，exam-bank 已改 Private 並測過（部署 #28 成功、大檔經 `/api/big` 正常）；其他 4 個子站還是 Public，之後照 `CLOUDFLARE-SETUP.md` 第八節第 4、5 步做。**
- **2026-11-05 舊網址轉址完成**：首頁 repo Pages Source 改成 GitHub Actions、跑了「舊網址轉到新網站」，5 個子站 Pages 關掉；實測 jenlin2002.github.io/、/app/、/english-quiz/、/vocab-king/topic.html?t=home-1 都轉到 bmlearn.pages.dev 同一頁（子站路徑回 HTTP 404 但內容是轉址頁，瀏覽器照樣跳轉）；/stock/ 不受影響。
- 還沒做：各裝置換新主畫面圖示、圖示 Bypass 應用程式、第二階段（Code.gs `cfUser_`）。

- 使用者選定：學習網站跟股票網站一樣用 Cloudflare 保護（但兩邊完全分開），BRANDEN、MELISSA 用自己的 Google 帳號、家長用自己的 Gmail 登入，不再「選名字＋4 位數 PIN」。
- 6 個 repo 由首頁 repo（jenlin2002.github.io）的 GitHub Actions「部署到 Cloudflare Pages」合成一個網站（Pages 專案 `bmlearn`，網址 **https://bmlearn.pages.dev**，路徑和 GitHub Pages 一樣；2026-11-05 從 learn-6td.pages.dev 改名，舊網址和 jenlin2002.github.io 都轉到這裡，後台步驟在首頁 repo `CLOUDFLARE-SETUP.md` 第七節），`functions/api/me.js` 用 Access 憑證＋`USER_MAP`（Cloudflare 變數，email 不放 repo）回傳登入者名字。
- `points.js`（各站副本內容相同）：在 Cloudflare 網址打開時問 `/api/me`，自動設定 `quizStudentName`、不出現「你是誰？」關卡；第一階段每台裝置第一次只問一次自己的 PIN；第二階段（Code.gs 加 `cfUser_`、Cloudflare 設 `POINTS_SECRET`）點數改走 `/api/points`，不用 PIN。登出會連 Google 登入一起登出。
  **2026-11-22 修正「每次 Google 登入都還要打 PIN」**：原因是 Google 登入時按「登出」（`logoutAll`）會把這台裝置所有 PIN 憑證清掉。改成 Google 登入時登出**保留**憑證；同時 `tokenOf()` 在 Google 登入時只給「登入者自己」的憑證（PARENT 例外），換人用同一台裝置拿不到上一個人的憑證去兌換；橫幅顯示兄妹餘額（`loadKids`，只讀）仍可用存著的憑證。8 份副本（含 textbook-review）已同步，`points.js?v=20261122a`。根本解法仍是第二階段（完全不用 PIN）。在 jenlin2002.github.io 舊網址一切照舊（2026-11-05 起舊網址改成轉到 bmlearn.pages.dev，使用者接受不再用舊 PIN 版）。
- 後台設定步驟、測試方法、第二階段 Code.gs 改法都在首頁 repo 的 `CLOUDFLARE-SETUP.md`。密碼、金鑰一律使用者自己在 Cloudflare／GitHub／Google 後台輸入。
- 之後新做的頁面照舊用相對路徑；子站寫死的 `https://jenlin2002.github.io/` 部署時會自動改成 `/`。Cloudflare Pages 單檔上限 25 MB、整站 20000 個檔（2026-11-04 約 15300 個），大檔（>24 MB）部署時自動改由 `/api/big` 轉給登入的人（2026-11-05 起；要有 `REPOS_TOKEN`，repo 改 Private 也能讀；金鑰到期要重做，見首頁 repo `CLOUDFLARE-SETUP.md` 第八節）。寫頁面照舊連原本的相對路徑，不用改。
## 課本習作重點複習 textbook-review（2026-11-21 公司電腦）

- 新子站 repo `jenlin2002/textbook-review`（**一開始就是 Private**、不開 GitHub Pages），網址 `https://bmlearn.pages.dev/textbook-review/`；已加進 workflow 的 `SUBSITES`，首頁「段考題庫」卡片後面加了一張卡。
- 內容：依興雅國中 115 學年度版本表，Melissa 七年級（翰林國文、英語 iE1、社會）、Branden 八年級（翰林國文、英語 iE3＋康軒社會），80 課、547 題；重點／必背／習作練習，依三次段考分組。資料在 `data/*.js`，來源是 `OneDrive\興雅國中\XXY\課本` 的課本與教用習作 PDF（康軒八年級歷史、公民從 `DAE5310\3.iso` 取出，亂碼頁用 Windows OCR）。題目為改寫，不是原題。
- 送成績用段考題庫同一個 Apps Script（`SHEET_ENDPOINT` 與 exam-bank `sync.js` 相同）。2026-11-22 接上 `points.js`（第 8 份副本，`textbook-review/points.js`；改主檔要一起同步）：自動帶登入者，整課做完送出每題 1 點，只練錯題不算點。還沒接訂正補點、全站字典。
- `REPOS_TOKEN`（fine-grained token `bmlearn-deploy`，Only select repositories、Contents 唯讀）2026-11-22 已加勾 `textbook-review`，現在勾了 6 個：english-quiz、nat-geo-reading、daily_life_listening、exam-bank、vocab-king、textbook-review。以後新增 Private 子站都要回來加勾，**不要改成 All repositories**（會連 stock-dashboard 等私人 repo 都能讀）。
- 2026-11-21 查 repo 公開狀態：Private＝exam-bank、textbook-review、english-quiz-plan、stock-dashboard；Public＝首頁 repo（刻意）、stock（GitHub Pages 短網址）、以及 **english-quiz、vocab-king、daily_life_listening、nat-geo-reading 這 4 個子站還是 Public**。使用者說「之後再來改」，改法照 `CLOUDFLARE-SETUP.md` 第八節（先確認 token 有勾 → Make private → Run workflow）。改完可用 `https://api.github.com/users/jenlin2002/repos` 對照確認。

## 使用者與工作方式（四個 repo 共用同一段，2026-10-13）

- 使用者在三個地方用 Claude Code：**家裡電腦、公司電腦**（兩台都有 GitHub Desktop，用它 Pull／Push）、**外出用手機 App（雲端版）**。學習成長網站已經做很久了，不用從頭介紹。
- **不用教 git／GitHub Desktop／PowerShell 的操作。** 改完直接開 PR 合併到 `main`（使用者另一台電腦用 GitHub Desktop Pull 就好），只要回報「改了什麼、合併到哪裡」。
- 一律用**繁體中文**回覆。
- **每次結束前**：把這次做的事、待辦更新到這個 CLAUDE.md，合併到 `main`，下一個地方 Pull 後就接得上。
- 學習網站的 repo（都在 jenlin2002 底下，GitHub Pages 從 `main` 發布）：
  `jenlin2002.github.io`（網站首頁＝成長學習館總入口、點數存摺、B&M 學習 App）、`english-quiz`（英文測驗系統）、
  `daily_life_listening`（美式生活館）、`vocab-king`（圖解單字）、`nat-geo-reading`（國家地理風閱讀）、`exam-bank`（段考題庫）。
  雲端版只讀得到這次有載入的 repo；要改的 repo 沒載入時，直接用 add_repo 加進來。
- 股票（`stock`、`stock-dashboard`）和學習網站分開，學習網站裡不要放股票相關的東西。

## 檔案與功能

- **右上角工具列（2026-10-18 使用者要求，像一般網站的登入區）**：`header` 裡的 `.top-right` 小按鈕（高 32px），桌機兩行靠右：第一行「安裝 App」、第二行（使用者 10-18 指定的位置）「🪙 BRANDEN 69｜MELISSA 48 點 ▼」（`Points.mount(el, { compact: true })`，點開下拉面板：每人點數、離 100 點的進度條與還差幾點、可換幾次電腦時間、🔥 連續學習天數、家長管理／我的測試存摺、規則；點外面或 Esc 收起；手機寬度面板橫跨畫面、只顯示數字）＋「登出」；手機寬度排成一行。標題下的大橫幅已拿掉。`points.js` 用 `?v=` 版本號載入（改 points.js 時要把 v 加一，否則瀏覽器會用快取的舊版，舊版不認得 compact，會把大橫幅塞進右上角——使用者 10-18 就遇到）；CSS 另外把非 compact 的橫幅在右上角藏起來當保險。
- `index.html`：BRANDEN & MELISSA 成長學習館，所有子網站的入口；上方有點數存摺橫幅（`points.js`）；「📱 安裝 B&M 學習 App」按鈕在**右上角**（`header` 裡的 `.app-btn`，2026-10-18 使用者要求從點數存摺下面移過去；手機寬度只顯示圖示＋名稱）。
- `points.js`：學習點數存摺＋PIN 登入關卡。訪客模式（不用 PIN、不計點數）程式還在，但 **2026-10-04 使用者決定先關閉**：`GUEST_ENABLED = false`，要開放時三個 repo 都改成 true。english-quiz、daily_life_listening 各有一份，**三份內容要一樣**；
  主檔在私人 repo english-quiz-plan 的 `points/points.js`。後端是 Google Apps Script（`POINTS_URL`）。
- `app/`：**B&M 學習 App**（2026-10-04），可「加入主畫面」的網頁 App（PWA）。一個入口放英文測驗系統與美式生活館。
  - `app/index.html`：入口頁；登入沿用 points.js 的關卡（BRANDEN／MELISSA 用 PIN；家長）。
  - `app/manifest.webmanifest`：`start_url` 是 `/app/`，`scope` 是 `/`，所以從 App 點進 `/english-quiz/`、`/daily_life_listening/` 仍在 App 裡。
  - `sw.js`（根目錄）：只快取 `/app/` 底下的入口頁，其他網站的請求不經過它。改了入口頁要把 `CACHE` 版本號加 1。
  - 圖示 `app/icon-192.png`、`icon-512.png`、`apple-touch-icon.png`。
  - iPhone 加到主畫面後，App 和 Safari 的登入資料是分開的，第一次在 App 裡要重新登入。
- 英文測驗系統裡不要放美式生活館的連結（使用者要求）。

## 2026-10-04 手機雲端版的工作紀錄

- 已合併：網站首頁 PR #1（B&M 學習 App、訪客模式；訪客模式之後依使用者要求關閉）、english-quiz PR #6、daily_life_listening PR #3（訪客模式＋手機版點數橫幅修正）。
- **還沒驗證**（雲端環境連不到網站與點數後端）：
  1. 真的手機上「加入主畫面」安裝 App、從 App 打開兩個網站。
  2. 在 App 裡用真的 PIN 登入 BRANDEN／MELISSA、做測驗加點（後端 Apps Script 沒有被改，應該照常運作）。
- **回家電腦第一件事**：把這裡（或任一 repo）的 `points.js` 複製回私人 repo english-quiz-plan 的 `points/points.js`，
  三份公開副本與主檔要一樣（公開副本多了 `GUEST_ENABLED` 開關〔目前 false〕與手機版橫幅修正），否則下次從 plan repo 部署會把這些改動蓋掉。
- 使用者的分工習慣：手機上用 Claude Code 雲端版做，回家用電腦接手；每次結束前要更新各 repo 的 CLAUDE.md 並合併到 main。

- **其他人＝家長開帳號（2026-10-04）**：除了 BRANDEN、MELISSA、家長，其他人要由家長在「家長管理 → 帳號管理」建立帳號（學生＝有存摺可賺點；只能練習＝不計點數），PIN 由家長設定；本人在關卡按「其他帳號登入」。訪客模式關閉（`GUEST_ENABLED = false`）。**要先更新 Apps Script 後端（貼新版 Code.gs → 部署新版本）才能用**，步驟在 plan repo `points/README-點數存摺.md` 最後一節。points.js 主檔與三個網站的副本已同步一致。

- **`/stock` 短網址（2026-10-12）**：`jenlin2002.github.io/stock` 轉到台美股看盤，**由另一個公開 repo `jenlin2002/stock` 提供**（GitHub Pages，main／root），不在這個學習網站 repo 裡；這裡不要放任何股票相關的東西（使用者要求學習網站和股票分開）。

## 測驗規則統一以段考題庫為準（2026-10-18 使用者要求，以後新做的測驗也照做）

- **成長學習館各單元有測驗的地方，作答、送出、計分、訂正方式一律以國中英語段考題庫（exam-bank `sync.js`）為準**（使用者已測試驗證 OK）：
  送出成績（全部作答才送）→ 馬上對答案（綠對紅錯＋正解）→ 有錯題時上方「✏️ 訂正錯誤」＋「錯誤全部訂正完畢再另加補送 1 點」（答對的鎖住、錯題清空重答）→「送出訂正」直到全對 → 補送 1 點（`Points.earn` `kind:'fix-bonus'`）；
  沒訂正完不能離開這一頁（擋連結、關分頁跳確認）；測試帳號 TEST、家長 PARENT 有「🚪 立即離開」；試算表每次訂正 mode／單元名稱註明「【第 N 次訂正】」、完成記「【全部訂正完成】補送 1 點」；點數只算第一次作答；「💾 暫存」＋自動暫存接續作答。
- 各站的做法：段考題庫 `sync.js`；圖解單字 `topic.html`；國家地理閱讀 `fixkit.js`（`points-glue.js` 載入）；英文測驗系統 `eqfix.js`；美式生活館 `lifefix.js`（engine.js、index.html 用）。
  英文測驗系統、美式生活館是「一題一題做、答完看解說」的形式，使用者選擇保留，只把結果頁改成訂正規則（只重做錯題、直到全對）。

## 我的字卡（2026-11-17 使用者要求，手機雲端版）

- 登入者可以把單字／句子存成字卡、自己分類；字卡存在點數存摺同一份 Google 試算表的「字卡」「字卡分類」分頁（每人一份，手機、平板、電腦同步）。後端是 english-quiz-plan `points/Code.gs` 的 `cardlist／cardsave／carddel／cardmove／cardstatus／deckadd／deckrename／deckdel`（用存摺的登入憑證；同一人同一個英文只存一張；答錯再加入時「錯次」+1）。**要重新部署 Apps Script 才能用**，沒部署前按 ☆ 會提示「後端還沒更新」。
- 全站共用前端 `/cards/cards.js`（首頁 repo）：`Cards.btn(card)` 產生「☆」按鈕（點了選分類／新分類存起來，已存的變 ★，可改分類或移除）；`Cards.addWrong([card…])` 把測驗答錯的字自動放進「錯題」。card 欄位：en、zh、pos、ex、exzh、img、audio（網站根目錄開頭的絕對路徑）、src（來源名稱）、url。需要 `points.js`（它開放了 `Points.call／Points.auth／Points.who` 給字卡用，7 份副本一致）。
- 「我的字卡」頁 `/cards/`（首頁 repo；首頁右上角「📇 我的字卡」、App 入口頁都有連結）：分類（新增、改名、刪除→卡片移到未分類）、字卡列表（多選後移動、刪除、標會了／還不會）、🔄 翻卡複習（可只看還不會的）、✏️ 小測驗（看中文選英文＋拼字，照段考題庫規則用 `/cards/fixkit.js`：送出、對答案、訂正、補送 1 點、暫存；答錯的字再加進錯題；點數 label `Cards｜分類名`）、🖨️ 印出（左正面右背面，對摺剪下）。
- 各站接法：圖解單字 `topic.html`（單字卡 ☆、三種測驗答錯自動加入）；英文測驗系統 `vocab/vocab.js`（國中2000字單字卡頁 ☆，會自動載入 points.js）、`grammar2/gquiz.js`（單字區測驗答錯自動加入）、`eqfix.js`（每週測驗的單字題 ☆、答錯自動加入）；國家地理閱讀 `points-glue.js`（Vocabulary 卡 ☆、克漏字答錯自動加入）；美式生活館 `engine.js`、`units.html`（場景單字、你要說的、你會聽到的句子 ☆）。段考題庫沒有接（題型不是單字卡）。
- 這個 repo：`cards/cards.js`、`cards/index.html`、`cards/fixkit.js`（國家地理閱讀那份的副本）；`index.html` 右上角多「📇 我的字卡」、`points.js?v=20261117a`；`app/index.html` 多一張「我的字卡」、`sw.js` CACHE 改 `bm-app-v3`。

## 全站字典（2026-11-18 使用者要求，手機雲端版）

- 各單元的英文（文章、文法講解、對話、投影片、單字卡、測驗解答）都能查字典：電腦**點兩下**英文字、手機平板**長按**（選取 1～3 個英文字會出現「🔍 查字典」按鈕）→ 小框顯示中文意思、程度（國中／高中）、原形（went→go、bears→bear）、🔊 發音（瀏覽器語音，沒有語音的裝置不會出錯）、☆ 存字卡、劍橋／Yahoo 外部字典、📖 字典頁、✏️ 自己加字卡（外部字典查到的意思可以貼上、改好再存成字卡）。
- **測驗還沒送出成績時不能查**（跳出「🔒 測驗還沒送出成績，先不能查字典喔！」）；送出後看解答、訂正中可以查（一題一題的英文測驗系統、美式生活館是「這一題還沒送出」不能查）。判斷寫在 `/dict/dict.js` 的 `blocked()`：段考題庫 `#examSubmitBtn`＋body `exam-locked`／`.q.fixing`、文法與單字測驗 `[data-act="submit"]`、每週測驗 `#nextBtn` 的 `data-fk-stage="pick"`、圖解單字 `#go`「送出成績」、fixkit 的 `kit.status==='open'`＋`kit.box`、美式生活館 `.qtop` 那一題的 `button.next` 還沒啟用。**新做的測驗**：照這些既有寫法就會自動擋；不一樣的寫法用 `(window.DictGuard = window.DictGuard || []).push(el => 要擋就回 true)`。不想被查的區塊加 `data-dict-off`。
  - 2026-12-12：gquiz 規則可以只擋一區——頁面有 `[data-dict-quiz-only]` 時，只有那個元素裡面送出前不能查（看影片學英文 `watch/vNN.html` 用，字幕、單字表隨時可查）；沒有這個屬性的頁面照舊擋整頁。同一天圖解單字 `topic.html` 也改成只擋測驗區（`#view` 加這個屬性；圖解單字的規則 `#go` 和 gquiz 規則共用 `inQuiz()`）。影片頁自己載 `dict.js?v=20261212a`，其他頁面的 v 沒改（行為不變，舊快取沒關係）。
- 字典資料 `/dict/data/a.json～z.json`（首頁 repo，約 3.6 萬個常用字＋2.8 萬個變化形，共 2.7 MB，查哪個字母才下載那一份）、`zh.json`（中文查英文用）；由首頁 repo `tools/dict/build_dict.py` 從 ECDICT（MIT 授權，`dict/data/LICENSE-ECDICT.txt`）產生，中文用 OpenCC s2twp 轉台灣繁體。
- 字典頁 `/dict/`（首頁右上角「🔍 查字典」、App 入口、我的字卡頁上方都有連結）：輸入英文（列出開頭相同的字）或中文（列出意思裡有這個詞的字）查；「🕘 查詢紀錄」（`/dict/#hist`）看自己查過哪些字、查了幾次，可排序、存字卡、刪除。
- 查詢紀錄：先存這台裝置（localStorage `dictHist:<登入者>`），有登入憑證時批次送到存摺試算表「查詢紀錄」分頁（Code.gs `dictlog／dictlist／dictdel`，`dictQ:<登入者>` 是還沒送出的佇列）。**要重新部署 Apps Script 才會同步到雲端**，沒部署前只記在各裝置。
- 載入方式：`points.js` 會自動載入 `/dict/dict.js?v=20261118a`（7 份副本一致；也開放了 `Points.tokenOf`）；沒載入 points.js 的頁面（文法講解、各種投影片、目錄頁）直接在 `</body>` 前加 `<script src="/dict/dict.js?v=20261118a" defer></script>`。查字典不會跳出登入關卡，按 ☆ 存字卡時才載入 points.js／cards.js。改 dict.js 要把 v 一起改。
- 這個 repo：`dict/dict.js`、`dict/index.html`、`dict/data/`、`tools/dict/build_dict.py`；`index.html` 右上角「🔍 查字典」、`app/index.html` 一張「查字典」、`cards/index.html` 上方連結、`sw.js` CACHE `bm-app-v4`；`cards/fixkit.js` 的 kit 多存 `box`；`points.js?v=20261118a`。

## WORD UP（已購買的網頁版）整合（2026-11-18 手機雲端版）

- 使用者在 WORD UP 網頁版（app.wordup.com.tw）有兩本書：《全民英檢初級單字一本通》（背單字）、《準！GEPT 新制全民英檢初級初試 10 回》（聽力＋閱讀模擬試題，2026-11-18 進度 12%）。使用者說的「全民英檢」就是第二本，也在 WORD UP 裡。
- WORD UP 沒有匯出、沒有 API，題目、中文、例句、音檔有版權，不搬進學習館；做法是放入口連結，加上家長在**電腦**的內建瀏覽器登入後讀取進度（雲端版不能登入使用者的帳號）。
- 已做：首頁卡片「WORD UP｜全民英檢單字＋模擬試題」、App 入口一張（都連到 app.wordup.com.tw，另開分頁，`sw.js` CACHE `bm-app-v5`）；字典小框顯示「🃏 WORD UP 單元名稱＋熟悉度」（讀 `/english-quiz/vocab/wordup/status.json`；學生看自己的，PARENT／TEST 看兩人的；本站測驗答對的字加註「本站測驗已答對」），程式在 `dict/dict.js` 的 `wordupHtml()`，dict.js 內部版本 `V = '20261118b'`。
- **2026-11-18（電腦版）**：兩人的 WORD UP 熟悉度與 GEPT 成績已讀進 english-quiz（`vocab/wordup/status.json`、`gept.json`，成績表在 `/english-quiz/vocab/wordup/` 上方，細節見 english-quiz 的 CLAUDE.md）。首頁（使用者要求）：新增卡片「📊 WORD UP 成績與單字熟悉度」連到 `/english-quiz/vocab/wordup/`（放在 WORD UP 卡片後面、空位卡片前面）；**刪掉「英文聽力高頻句練習」卡片**（和美式生活館都連到 daily_life_listening，重複）。App 入口頁 `app/index.html` 也在 WORD UP 方塊後面加了同樣的「📊 WORD UP 成績與單字熟悉度」方塊，`sw.js` CACHE 改成 `bm-app-v6`。同一天首頁卡片名稱（使用者定）：段考題庫卡片＝「國中段考題庫大全」；英文測驗系統卡片＝「Grammar Course Hub｜文法課程總目錄」（中文保留，英文原本的 English Quiz 和中文對不上），說明改成目前內容（兩期課程、文法 20 單元、2000 字）。
- **單字學習總目錄 `/vocab/`（2026-11-18 使用者要求）**：首頁一張「🔤 Vocabulary Hub｜單字學習總目錄」卡片（取代原本的「圖解單字」「WORD UP｜全民英檢單字＋模擬試題」兩張），點進 `vocab/index.html`：01 圖解單字（/vocab-king/）、02 國中2000字．分科練習（/english-quiz/vocab/）、03 WORD UP（外部，另開分頁）、04 我的字卡（/cards/），下面快速連結：我的字卡、查字典、查詢紀錄。**「📊 WORD UP 成績與單字熟悉度」使用者指定留在首頁**，不放進單字總目錄。新的單字網站之後加在這一頁。App 入口一致：WORD UP 方塊換成 Vocabulary Hub 方塊（我的字卡方塊保留，等於網頁右上角的按鈕），`sw.js` CACHE `bm-app-v7`。
- **App 入口和首頁一致（2026-11-18）**：使用者發現 App 看不到國家地理閱讀；App 方塊改成照首頁卡片順序與名稱：Grammar Course Hub｜文法課程總目錄、Nat-Geo Reading（新加）、Vocabulary Hub、國中段考題庫大全（新加）、美式生活館、WORD UP 成績與單字熟悉度，最後是查字典、我的字卡（工具）。`sw.js` CACHE `bm-app-v8`。**之後首頁新增或改名卡片，App 入口要一起改。**
- 待辦（等使用者選）：① WORD UP 剩下 51 個複習單元（自編內容）② ~~GEPT 10 回成績整理進學習館~~（11-18 已做）③ 自己出題的全民英檢初級形式練習（聽力、閱讀，照段考題庫規則）④ 熟悉度定期更新（電腦）。

## 連續學習紅利＋稱讚畫面（2026-10-18）

- 送出測驗後跳出稱讚卡（得幾點、連續第幾天、還差幾點到 100 點）；每跨過 100 點跳出大的恭喜兌換畫面。
- 連續學習紅利：第 2 天 +2、第 3、4 天 +3、第 5 天起每天 +4（2026-10-18 使用者改），中斷就重算；不算在每天 50 點上限內；存摺分頁記成類型「紅利」。
- **答對率計分（2026-10-18）**：答對 1 題得幾點看答對率（第三版，2026-10-18 使用者定）：低於 30% 0.25、30～50% 0.5、50～60% 0.8、60～70% 1、70～90% 1.2、90% 以上 1.5、全對 2，四捨五入成整數（80～90% 使用者沒另外寫，同 7～8 成）；後端 `Code.gs` 的 `CONFIG.RATE_TIERS`，要重新部署 Apps Script 才生效。
- **段考訂正完成補送 1 點（2026-10-18）**：段考題庫錯題全部訂正完成後 `Points.earn({kind:'fix-bonus'})`，後端 `fixBonus_()` 記一筆類型「訂正獎勵」+`CONFIG.FIX_BONUS`（1）點，同一份考卷每天一次、不算每天上限與連續天數；要重新部署 Apps Script 才生效（舊版後端會當成一般賺點、全對每題 2 點＝給 2 點）。
- 程式在 `points.js`（7 份副本內容一致，主檔在 english-quiz-plan `points/points.js`）與後端 `Code.gs`（`CONFIG.STREAK_BONUS`）。
- **要先更新 Apps Script 後端（貼新版 Code.gs → 部署新版本）紅利才會開始算**，步驟在 english-quiz-plan `points/README-點數存摺.md` 最後一節。

- **GitHub Pages 部署卡住（2026-10-18）**：PR #10 合併後「pages build and deployment」一直排隊／進行中（沒有任何 job），網站停在上一版。處理方式：到 Actions 取消那次部署，再推一個新的 commit 到 main（例如更新這份 CLAUDE.md）觸發新的部署；單純 Re-run 那次不一定會好。查部署狀態：Actions → pages build and deployment。


## 寫作園地（2026-11-21）

- 首頁卡片「Writing Hub｜寫作園地」→ `/english-quiz/writing/`（內容在 english-quiz repo，說明見那邊 CLAUDE.md「寫作園地」一節）。
- 這個 repo 的 `functions/api/write-check.js`：登入者送短文 → LanguageTool 文法拼字＋Cloudflare Workers AI 老師建議（綁定名稱 `AI`，沒綁定時回 `aiReady:false`）。開啟步驟在 `CLOUDFLARE-SETUP.md` 第九節（家長自己在 Cloudflare 後台操作）。
- 同一天：`cards/index.html` 播放支援英文測驗系統的合併音檔（`all.mp3#t=`），舊字卡的小音檔路徑會查 `all.json` 對應。
- **School Hub｜學校段考專區（2026-11-25 使用者要求）**：首頁的「國中段考題庫大全」「課本習作重點複習」兩張卡片合成一張「🏫 School Hub｜學校段考專區」，連到新目錄頁 `/school/`（樣式照 `/vocab/`，裡面 01 課本習作重點複習 → /textbook-review/、02 國中段考題庫大全 → /exam-bank/）。兩個網站原本的網址不變；App 入口頁（`app/index.html`）的段考題庫磚沒有動。同一天首頁也加了「🎧 Listening Hub｜聽力訓練」卡片（/english-quiz/listening/）。
- **贏家習作練習（2026-12-13 使用者要求）**：School Hub 第 03 張卡片「🏆 贏家習作練習」→ `/school/winner/`（目錄分 BRANDEN、MELISSA 兩區，每人底下再分科：🔬 自然、📐 數學…，卡片手動加）。使用者拍學校的贏家練習卷、平時考、作業照片，Claude 逐題自己重算，做成訂正頁：表格欄位「題號／孩子的答案／正解／錯在哪裡」，最後整理該科「常犯的錯」；頁面上方「🙈 遮住正解和原因」可以先自己重算（點格子偷看，記在 `winnerHide`）。**一科一頁**（使用者要求自然、數學分開），檔名 `<名字>-<科目>-<日期>.html`，例如 `branden-science-20261211.html`、`branden-math-20261211.html`（第一批：自然週考 10＋加強輔導第 11 回、數學第 11 次平時考＋輔導卷 2）。看不清楚的字跡要註明；老師沒標但其實錯的、老師打勾但最後答案不對的，也要寫出來。MELISSA 還沒有資料。首頁 School Hub 卡片說明加了 ③。
  - **依段考分組、和課本習作互相連結**（使用者：「以上都是第三次段考，和國中第三次段考習作是相對呼應的」）：目錄每人底下先分「第三次段考」（範圍照 textbook-review 各課的 `exam: 3`，附八年級自然／數學課本習作連結），再分科；訂正頁 eyebrow 標「第三次段考」，上方「📖 對應課本習作」連到 `/textbook-review/#/l/g8_nature/main/5-1` 等課次。反方向：`school/winner/links.js` 的 `WINNER_LINKS`（key＝`科目代號/課次 id`，例如 `g8_math/4-1`）由 textbook-review 的 index.html 載入，課次頁上方出現「🏆 贏家練習訂正」連結（textbook-review `app.js?v=20261213a`）。**新增訂正頁時要在 links.js 加對應課次**。
  - **考卷做成網頁試題卷**（2026-12-13，使用者要求，第一份 `school/winner/branden-math-p11.html`＝數學第 11 次平時考）：`python tools/winner/build_exam.py exam_branden_math_p11` 產生（資料檔 `tools/winner/exam_<名字>_<科目>_<卷>.py`：`EXAM` 頁面資訊、`Q` 每題原題／孩子的答案／ok（True、False、'?' 看不清楚）／正確算式／分析／redo／extra，`KEYS` 重新練習的正解與常見錯誤答案提示）。三個分頁：① 📄 試卷詳解（錯題紅色、看不清楚橘色、答對也附算式和分析）② ✏️ 錯題重新練習：每題大手寫區（canvas，黑筆／紅筆／橡皮擦／復原）＋📷 上傳照片（縮到 1400px 存 localStorage）＋最後答案格（數字集合比對，順序不限、分數 6/5、小數也行）→「送出成績」第一次計分（`Points.earn` label `Winner …・重新練習`、mode「贏家重新練習」、wrong 題號；沒登入不送）→ 錯的格子顯示寫了什麼、錯在哪一步（KEYS 的 traps，沒對到就給通用提示）＋正確算式 →「送出訂正」到全對，補 1 點（fix-bonus）；訂正中關分頁會跳確認；錯過的題目有「🤖 問 AI」：本站 AI `/api/ask-math`（Workers AI，同寫作園地的 `AI` 綁定，要登入、每台裝置每天 30 次）、💬 ChatGPT（開 `chatgpt.com/?q=` 帶好問題）、✨ Gemini（複製問題後開 gemini.google.com，要自己貼上）——都不用金鑰 ③ ➕ 額外練習：每種錯題再 1 題（手寫、照片、看答案，不計分）。共用 `school/winner/exam.js`、`exam.css`（`?v=20261213a`）。手寫、照片、作答都只存在那台裝置（`winnerPad:`、`winnerPhoto:`、`winnerRedo:<頁面>:<登入者>`）。測試：127.0.0.1 沒登入、`Points` 換成記錄函式，故意答錯 5 題（各種 trap 提示都對）→ 58 分 → 訂正到全對；手寫存檔、ChatGPT 網址、本站 AI 本機失敗時的提示、手機寬度都檢查過；**本站 AI 沒有真的跑過**（要部署、登入 bmlearn、家長開 Workers AI）。
  - 同一天（使用者：「好，三份都做」）再做三份：`branden-math-f2.html`（數學輔導卷 2，22 題、重新練習 14、額外 14）、`branden-sci-w10.html`（自然週考 10，只拍到第 1 頁 18 題，重新練習 8）、`branden-sci-k11.html`（自然第 11 回，32 題，重新練習 11）。資料檔 `exam_branden_math_f2.py`、`exam_branden_sci_w10.py`、`exam_branden_sci_k11.py`。`build_exam.py` 新增 `G()` 畫溫度—時間折線圖（SVG；線的第三個元素寫 'start' 時標籤放起點）、`TBL()` 小表格；選項本身是圖的題目只寫「選項是圖，請看原卷」（沒有重畫選項圖）。KEYS 正解可以是選項字母、數字（可帶 卡／°C／分鐘 等單位）或文字 `T:甲|甲杯`（任一寫法都算對）。原卷答案塗掉看不清楚的題目記 ok='?'（橘色）也放進重新練習。測試：4 份頁面在 127.0.0.1 沒登入的 iframe 裡，每格先填常見錯誤答案（每個都出現對應的錯誤提示）→ 再填正解訂正到「全部訂正完成」，沒有 JS 錯誤、沒有送出點數；手機寬度三個分頁都不超出。
  - **🤖 請 AI 看我的算式**（同一天，使用者問手寫區會不會批改→選「用本站 AI」）：重新練習每題在送出成績後、額外練習在按「看答案」後出現按鈕，把手寫區（鋪白底、JPEG，最大 1024px；沒手寫就用最後一張照片）＋題目、正解、正確算式、孩子寫過的答案送到 `functions/api/check-work.js`：Workers AI 看圖模型 `@cf/meta/llama-3.2-11b-vision-instruct`（變數 `VISION_MODEL` 可換），回答「我看到的算式／批改／建議」三段。這個模型第一次要送 `{prompt:'agree'}` 同意 Meta 授權，程式遇到要求同意的錯誤會自動送一次；圖片先試放在 messages 的 `image_url`，失敗再用舊的 `image` 位元組陣列欄位（官方文件沒寫清楚新寫法）。每台裝置每天 20 次（`winnerChk:日期`）。本機只用假的 fetch 測過送出的內容和顯示，**真的 AI 沒跑過**；上線後要登入 bmlearn 實際按一次確認，若一直失敗看 `/api/check-work` 回傳的 `detail`。
  - **手寫區加長、拉桿、全螢幕**（同一天使用者要求）：工具列多「➕ 加長」（每次 +480，最多 4800，高度記在 `winnerPadH:`，寫過的不會不見）和右上角「⛶ 全螢幕／🗗 縮小」（支援的瀏覽器用真的全螢幕，iPhone 等用蓋滿畫面；進入時寫字區不夠長會自動加長到填滿畫面；Esc 也能縮小）；外框固定高度，右邊黃色拉桿可以拖、點軌道跳過去（觸控時手指在寫字區是寫字，不能捲動，所以要拉桿）。請 AI 看算式時只裁有寫字的範圍送出。單題「🗑 清除」不會變回原本長度，整頁清除才會。`exam.js`／`exam.css?v=20261213b`（`build_exam.py` 改了，四份重產）。本機測：加長、重新整理後長度還在、拉桿拖到底／頂、全螢幕（手機寬度填滿、縮小後恢復）、裁切範圍都對；真實手機、iPad 觸控沒測。
  - **🔎 辨識整理**（同一天使用者要求）：手寫區工具列多一個按鈕。前端依「每一列有沒有墨水」把手寫切成一行一行（間隔小於 24 合成同一行，分數上下算一行），每 8 行疊成一張圖、左邊畫紅色編號，送 `/api/check-work` `mode:'ocr'`（看圖模型回 JSON 陣列）；手寫區下方列出 1、2、3…（每行有原本手寫的小圖＋辨識文字），每行可「✏️ 訂正」：在小格子重寫→「✅ 訂正完成」用 `mode:'ocr1'` 重新辨識（或直接打字），可「✕」刪行、「➕ 新增一行」。存在 `winnerLines:<頁面>:<題>`（含手寫區指紋，手寫改過就顯示「⚠️ 結果可能是舊的」）。之後「🤖 請 AI 看我的算式」：辨識結果沒過時、每行都有字、沒有「?」時，送 `lines` 讓文字模型 llama-3.3-70b 逐行批改（【逐行批改】✔／✘、【結論】、【建議】），否則照舊看圖。每台裝置每天辨識 60 次（`winnerOcr:日期`）。`exam.js`／`exam.css?v=20261213c`。本機用假的 AI 回應測過：切行（含分數合併）、辨識列表、手寫訂正、打字訂正、改用文字批改、手寫改過變回看圖、重新整理後還在、手機寬度。**真的辨識準不準沒測**（要上線、登入、開 Workers AI）。
  - 使用者上線後按辨識整理出現「家長還沒開啟 Workers AI」（＝`env.AI` 沒有綁定）。原本 check-work／ask-math 只認 Workers AI；改成共用 `functions/_ai.js`（和段考題庫 `/api/work-check` 同一套：Workers AI 看圖模型 llama-4-scout → mistral-small-3.1 → gemma-3-12b → llama-3.2-11b-vision，文字模型 llama-3.3-70b → 3.1-8b，都不行再用 Gemini `GEMINI_API_KEY`），兩個有一個就能用；失敗時回 `tried` 列出每個模型的錯誤。辨識時 AI 認為是塗鴉、小點的行回空字串，前端自動拿掉並提示。用假的 env／fetch 測過 Gemini 備援，真的服務沒測。
  - **📝 顯示打字版**（2026-12-14）：辨識整理有結果後，工具列出現「📝 顯示打字版」，按了手寫區換成橫線紙上的打字版算式（1. 2. 3.，數學字型），筆、橡皮擦、加長等手寫工具先藏起來；再按「✍️ 回到手寫」切回。打字版跟著辨識結果（訂正、刪行、新增）即時更新，手寫改過也會顯示「⚠️ 可能是舊的」。不記住切換狀態（重新整理回手寫）。`exam.js`／`exam.css?v=20261214a`。另外也告訴使用者：iPad 隨手寫（Scribble）、Windows 手寫面板、Gboard 手寫可以直接在文字框寫字轉打字，不用 AI。
  - **🧪 元素週期表練習卷（2026-12-18，使用者要求放進 BRANDEN 自然區）**：`school/winner/branden-sci-periodic.html`，獨立一頁（不用 exam.js／points.js，不記點、不送試算表；最佳分數存在那台裝置 `ptq-best`）。題目整理自使用者 12-07 寄給 Branden 的元素口訣筆記：A 前 20 號元素、B 主族口訣、C 週期表與分類、綜合挑戰，選擇＋填空、即時解析、只重練錯題。目錄 `index.html` 自然區加一張卡片；沒有加 links.js（不是訂正頁）。
  - **第二批：自然第 12 回＋數學 4-2 基礎卷 10（2026-12-22，使用者拍照，要「依照錯誤的題型＋額外練習」）**：訂正總表 `branden-science-20261218.html`（71 分，錯 9 處）、`branden-math-20261218.html`（40 分，錯 12 處）多了一區「**依錯誤的題型分類＋額外練習**」：每類寫錯了哪幾題、觀念重點，附 3～5 題新練習（`<details>` 按「👀 看答案」），兩科各 4 類 18 題；錯題表多一欄「題型」。以後新的訂正總表照這個格式做。試題卷 `branden-sci-k12.html`（資料檔 `exam_branden_sci_k12.py`，重新練習 9）、`branden-math-b10.html`（`exam_branden_math_b10.py`，重新練習 11）。考卷的 5-3／5-4 是課本習作的 5-4／5-5，links.js 加了 `g8_nature/5-4`、`5-5`、`g8_math/4-2`。判讀：老師在題號畫斜線＝扣分；紫紅筆多半是孩子訂正，記第一次的答案；扣分數和紅筆對不上時寫出推斷（自然第 7 題空白、填充 3(2)）；數學 1(2)「−3 或 0」和計算 2 值其實是對的，頁面請孩子問老師。
  - **答案格可以打根號（2026-12-22）**：`exam.js` 的 `canon()` 遇到 √、±（或打 r、sqrt、+-）就把每個答案算成小數比對（`evalExpr`：+−×÷、括號、√、省略乘號 2√2），所以 KEYS 可以寫 `'(5±√41)/2'`、`'-1±√5'`，trap 也一樣（例如 `'5/2±√41'`）。`build_exam.py` 的 `V = '20261222a'`，六份試題卷重產。測試（127.0.0.1 沒登入）：數學 11 格各種寫法（`-1+-r5`、`22 or -18`、`(5+-r41)/2`）都判對、`5/2±√41` 出現對應提示、訂正到全對；自然 9 格錯誤提示都對；測完清掉作答暫存。
  - **🔎 辨識整理加快**（2026-12-16，使用者買了手寫筆，嫌辨識慢）：① 每行手寫算指紋（`lineFP`），辨識過、沒改過的行記在 `winnerLines:…:cache`，再按只送新寫或改過的行；② 寫完停 2 秒在背景先辨識新的行（`O.idle()`→`auto()`，不顯示錯誤，每台裝置每天 200 次 `winnerOcrAuto:`；按鈕的 60 次另外算），按「🔎 辨識整理」時多半已經好了；③ 每 4 行一組、最多 3 組同時送（原本 8 行一組、依序等）；④ 送出的圖每行縮到最高 80px、寬 760px、JPEG 0.75（6 行約 30 KB）；⑤ 後端 `functions/_ai.js` 的 `runAI` 加 `timeoutMs`，辨識時單一模型 15 秒沒回就換下一個，`max_tokens` 依行數（80＋60×行數）。`exam.js`／`exam.css?v=20261216b`。測試（假的 AI 回應、每次 1.5 秒）：寫 6 行停筆 → 背景 2 組同時送（19＋10 KB）→ 按按鈕 75 ms 出結果、沒有再送；多寫 1 行再按只送那 1 行。真的 AI 速度沒測。
- **Video Hub｜看影片學英文（2026-12-12 使用者要求）**：首頁在 Listening Hub 後面加「🎬 Video Hub｜看影片學英文」卡片 → `/english-quiz/watch/`（內容在 english-quiz repo，見那邊 CLAUDE.md「看影片學英文」）。`tools/progress/build_catalog.py` 多一個 hub「看影片」（掃 `english-quiz/watch/vNN.html`），已重跑 `progress/catalog.json`。App 入口頁沒有加。

- **📊 學習進度對照表（2026-11-25 使用者要求「在主頁做一個各單元 HUB 有做測驗的進度對照表」）**：首頁卡片下面 `<div id="progressBoard">`，程式 `progress/progress.js?v=20261125a`。七個區塊（文法、閱讀、單字、聽力、寫作、美式生活館、國中段考）每個一條進度條「做過幾個／共幾個（%）」＋第一次平均答對率，點開看每個單元（✓ 做過、黃色＝最高不到 60%、白色＝還沒做，連到該測驗）。學生看自己的；PARENT 有 BRANDEN／MELISSA 切換。課本複習、段考題庫依年級分人：七年級＝MELISSA、八年級＝BRANDEN；段考題庫根目錄的康軒七下平時考兩人都算。
  - **國中段考展開後各科分列（2026-12-29 使用者要求，原本各科混在一起很亂）**：同一組裡有兩科以上就一科一列（左邊科目＋做過幾個，右邊單元）：課本習作＝國文／英語／社會・地理／歷史／公民，翰林、康軒社會題庫＝地理／歷史／公民。程式 `progress.js` 的 `splitSubj()`，科目由單元名稱開頭判斷，`catalog.json` 不用改；以後新的組只要單元名稱以科目開頭就會自動分列。`progress.js?v=20261229a`。
  - 單元總表 `progress/catalog.json` 由 ``tools/progress/build_catalog.py`` 掃描六個 repo 產生，每個單元記測驗名稱（label）。**新做了單元就重跑再 Push**。各站的 label：第一期 `Week N`、第二期 `II …`、文法分科 `G8 Grammar UN`、單字 `Vocab W2000／W2000P2／LALA／WORDUP UN`、圖解單字 `Vocab｜標題 英文`、聽力 `Listening B01`、寫作 `Writing UN`、國家地理 `NatGeo｜<title>`、生活館 `Life｜場景名`、課本複習 `課本複習｜科目 課 標題`、段考題庫 `<title>（X卷）`（A／B／C 卷算同一回；檔名 testN，社會科是 geoN／histN／civN——2026-12-11 才補掃社會卷，之前翰林社會七、八上、康軒社會八上都不在進度表）。段考題庫的點數（＝進度表、每日紀錄）要等錯題全部訂正完、按「📤 送出成績」才記；只交卷沒送出成績，只有段考試算表有紀錄。比對：紀錄是「label・模式」，以 label 開頭且下一個字是 ・（( 或結尾才算（Week 1 不會對到 Week 10）。
  - 做過哪些：點數後端新 action `progress`（english-quiz-plan `points/Code.gs`）：`earn` 每次都寫進新分頁「測驗紀錄」（時間、姓名、測驗、模式、答對、題數；超過每天上限、重複也記），`progress_` 整理成 `{ "label・模式": [第一次日期, 最後日期, 次數, 最高%, 第一次%] }`；「測驗紀錄」開始以前的從存摺「賺點」項目補（那時超過上限的沒有記到）。本人憑證看自己，管理者憑證可看孩子。**要家長在 Apps Script 貼上新版 Code.gs → 部署新版本**，沒部署前首頁顯示「進度功能還沒啟用」。
  - **📅 每日紀錄（2026-12-06 使用者要求「各單元的進度除了 Excel，也要能在網頁查詢」）**：進度表上方兩個分頁「📊 單元進度」「📅 每日紀錄」。每日紀錄＝最近 14 天 × 各區（文法、閱讀、單字…）每天送出幾份測驗的表格，點日期或數字看那一天的明細（時間、哪一區哪個單元〔可點進去〕、模式、第一次答對幾題／%、錯題訂正完成）。後端新 action `history`（Code.gs `history_`，同 progress 的權限，回傳最近 60 天「測驗紀錄」每一筆＋存摺「訂正獎勵」）。**要家長重新部署 Apps Script 才會出現資料**，沒部署前顯示「每日紀錄還沒啟用」。`progress.js?v=20261206a`。同一天加了「答錯清單」：`Points.earn({…, wrong})` → Code.gs「測驗紀錄」第 7 欄「第一次答錯」→ 每日紀錄明細用紅字顯示（單字＝答錯的字＋中文，文法／聽力／寫作造句＝題號＋正解；圖解單字也有）。每週測驗、段考題庫、國家地理、美式生活館還沒送答錯清單（細節在 english-quiz CLAUDE.md「每日學習紀錄在網頁看」）。`progress.js?v=20261206b`。

## 🌳 單字小森林（2026-12-16 試做，手機雲端版）

- 使用者想加強背單字的激勵（「背完 10 個字可以玩遊戲、種樹、養小雞、單字拼圖」）。**單字以 WORD UP 為主、國中2000字為輔**（使用者和孩子談好的）。
- 頁面 `/forest/`（`forest/index.html`，全部程式在這一頁），首頁右上角「🌳 我的森林」。每個單元一棵樹：**本站測驗答對 1 個字＝1 滴養分**（讀 `vocabWords:<登入者>` 的 'm'，和單字卡紅字／灰字同一份紀錄），依答對比例 🌰 種子→🌱 發芽（>0）→🌿 小樹（30%）→🌳 大樹（60%）→🌸 開花（100%）。🐛 小蟲＝本站答錯，或還沒在本站考過但 WORD UP 不熟（status.json 的不太熟／很模糊／沒印象）；「抓蟲」連到該單元測驗（測驗只出還沒答對的字）。WORD UP 熟記但還沒在本站考過的字標 🃏，不算養分（照 11-04「以本站測驗為準」）。
- 🧩 單字拼圖：這個單元每答對 10 個字（全部答對再 1 次）可玩 1 次。隨機一張答對過的字的照片切成 3×3；答 9 題「看中文選英文」各得一塊（隨機放格子），再點兩塊交換位置拼回原圖，最後拼出照片的英文字 → 孵出一隻 🐣（小雞以那個字命名）。**不給點數**（點數能換電腦時間／零用錢，避免通膨）。
- 試做版只開 WORD UP A-I（`/english-quiz/vocab/wordup/u01.html`）和國中2000字 Unit 1（`/english-quiz/vocab/w2000/u01.html`），其他樹是「還沒開放」；**加單元＝在 `UNITS` 加一行**（g＝'wu' 或 'w2000'、page、quiz），單字表直接讀單字卡頁的 `.vc-card`。
- **跨裝置同步（2026-12-16 同一天加）**：`sync/sync.js`（`KVSync`，dict.js 會自動載入，全站頁面都有）把 `vocabWords:<登入者>`（單字答對／答錯，國中2000字、WORD UP 測驗與單字卡共用）和 `forest:<登入者>` 送到存摺試算表「個人資料」分頁合併再存回來（Code.gs `kvsync`）。規則：同一個字任一台答對就是答對；玩過次數取最大；小雞依 id 合併。打開頁面 1.5 秒後、離開／切走頁面時同步；只送上次同步後改過的字，每批最多 150 個（點數後端用 GET 網址）。家長（管理者憑證）看孩子的森林＝讀雲端（只能看、拼圖按鈕停用）。後端還沒更新時當天不再試、只用本機。已知限制：國中2000字測驗頁「清除紀錄、全部重新測驗」清掉的字，同步時會從雲端合併回來。**要家長重新部署 Apps Script 才會同步**。測試：本機 Playwright＋真的 Code.gs（mock）：兩台裝置互相同步、小雞同步、一般單元頁做完同步、家長讀孩子的雲端紀錄。
- 進度（玩過幾次、小雞）存在 `forest:<登入者>`（同步見上一項）；PARENT／TEST 有「我自己（測試用）／BRANDEN／MELISSA」切換（預設自己，看的是這台裝置的紀錄；家長自己做 A-I 測驗就能試玩）。孩子覺得好玩後：開放全部 53 個 WORD UP 單元＋國中2000字、測驗稱讚卡加「💧 +N 養分」、單字卡頁顯示那棵樹、更多小遊戲（翻牌配對、單字泡泡、限時快答、收集卡冊）。
- 測試：本機 Playwright 假資料（A-I 答對 12、2000字 Unit 1 答對 2），拼圖答錯會抖、答對 9 塊、交換拼回、拼錯字有提示、孵出小雞後拼圖次數用完；手機寬度不超出畫面。

## 全站測驗改成「確認交卷 → 訂正 → 送出成績」（2026-12-16，使用者：「剩下的也改」）

- 繼 gquiz.js（單字、文法、聽力、寫作造句、看影片）之後，其他測驗程式也改成和單字配對一樣：**交卷只對答案（不記點、不送試算表）→ 訂正到全對（每次訂正不另送試算表）→ 按「📤 送出成績」才 `Points.earn` 第一次的分數、寫試算表第一次的作答，有訂正再補送 1 點**（fix-bonus＋試算表「【全部訂正完成】補送 1 點」，延後 2.5 秒送）。交卷後到送出成績前不能離開這一頁（TEST／PARENT 的「🚪 立即離開」照舊）。第一次就全對也要按「送出成績」。
- 各程式：國家地理閱讀＋我的字卡小測驗 `fixkit.js`（兩份一樣，kit.status 多 `ready`／`sent`，按鈕「✅ 確認交卷」，訂正列出現「📤 送出成績」）；美式生活館 `lifefix.js`（一題一題做完的成績畫面出現「📤 送出成績」，`f.ready`／`f.sent`／`f.send()`）；圖解單字 `topic.html`（`z.status` 多 `ready`／`done`，`#go` 依序是「✅ 確認交卷」「送出訂正」「📤 送出成績」）；每週測驗 `eqfix.js`（第一、二、三期，頁面的 `syncResult` 第一輪先存起來，成績頁「📤 送出成績」才呼叫）；贏家重新練習 `school/winner/exam.js`（phase 多 `ready`）。段考題庫 `sync.js` 原本就是這樣，沒改。
- 字典：圖解單字的「測驗還沒交卷不能查」規則改成看 `#go` 文字是「✅ 確認交卷／送出訂正／送出成績（舊頁面）」（首頁 repo `dict/dict.js`；topic.html 載 `dict.js?v=20261216a`）。
- 版本：`fixkit.js?v=20261216a`（國家地理 `points-glue.js?v=20261216a`，72 頁；首頁 `cards/index.html`）、`lifefix.js?v=20261216a`（47 頁）、`eqfix.js?v=20261216a`（54 頁）、`exam.js`／`exam.css?v=20261216a`（贏家 4 頁＋`tools/winner/build_exam.py`）。
- 測試（127.0.0.1、假名字 ZZTEST、`Points.earn` 換成記錄函式、擋掉試算表）：國家地理第 1 週閱讀理解、美式生活館速食點餐聽力測驗（全對、答錯 3 題兩種）、圖解單字 home-4 拼字、第二期 W3 和第一期第 1 週文法測驗、贏家自然週考 10：交卷時都沒有記點、沒送試算表；訂正到全對才出現送出成績；送出後點數＝第一次分數＋補 1 點、試算表兩筆；送出前離開會跳確認、送出後不會。我的字卡小測驗用同一支 fixkit，沒有另外跑。真的後端沒測。
- 這個 repo：`cards/fixkit.js`（和國家地理那份一樣）、`dict/dict.js`（圖解單字規則）、`school/winner/exam.js`。

- **每日紀錄顯示段考題庫作答時間（2026-12-26，`progress.js?v=20261226a`）**：「第一次答錯」欄開頭的「⏱ N 分 N 秒｜」拆出來顯示「⏱ 作答時間」，其餘照舊當答錯清單。計時在 exam-bank `sync.js`，細節見 exam-bank 的 CLAUDE.md「測驗計時」。
- **贏家習作練習加計時（2026-12-26，`exam.js`／`exam.css?v=20261226a`，6 份試題卷＋`build_exam.py` 的 `V`）**：登入後第一次打開「✏️ 錯題重新練習」分頁開始計時（切到別的分頁照樣計），第一次「確認交卷」成功才停，訂正不計時；規則同段考題庫（離開頁面暫停、寫過答案或算式才接續、休眠超過 30 分鐘不算、重新作答歸零）。時間存在 `winnerRedo:` 的 `ms`、`first.ms`；右上角 `.exam-clock` 固定，位置由 `placeClock()` 算（避開分頁列，手寫區全螢幕時移進手寫區裡）。送出成績時放在 `Points.earn` 的 `wrong` 開頭「⏱ N 分 N 秒｜」，每日紀錄拆開顯示。計時功能之前交的舊成績不顯示時鐘。元素週期表練習卷沒有交卷，沒加。本機用假名字 ZZTEST 測過，真的後端、iPad 沒測。
- **贏家習作手寫區全螢幕＝左手寫、右 AI 老師（2026-12-27，家裡電腦，使用者用 Wacom Intuos S，參考蒙恬「AI 數學家教王」的版面；`exam.js`／`exam.css?v=20261227a`）**：
  - 寬螢幕（≥1000px 且橫的）按「⛶ 全螢幕＋AI 老師」→ `.pad.full.tutor`：上面題目（放不下就移到右欄）、左下黃框手寫區固定 16:10（`tutorKit().size()`，和 Intuos S／M 書寫區同比例，貼齊螢幕左邊和下緣，1920×1080 時是左 0、上 130、右 1520、下 1080）、右欄答案格（`.ansrow` 暫時搬進去，縮小時搬回）、AI 老師、辨識結果。Wacom Center 把螢幕範圍框成黃框，設定一次每題都對得上；右欄「🖊 Wacom 數位板怎麼設定」顯示座標。工具列（提示、批改、上一題、下一題）都在黃框內，筆點得到。觸控平板不限 16:10；手機維持原本的全螢幕。
  - AI 老師：給我提示／舉個例子／還是不懂（`/api/check-work` 新 `mode:'tutor'`，不給答案，每台裝置每天 40 次）、完整解答（本站算式，不用 AI）、批改我的算式（和原本同一支）。**錯題重新練習在確認交卷前全部鎖住**（不影響第一次分數）；額外練習隨時可用。
  - 辨識：行距太近、寫歪時好幾行會黏成一塊，原本被縮成 80px 高、AI 看不清楚；現在高度超過 130 的整塊用 `mode:'page'` 送出、AI 自己分行（背景辨識不送這種，省額度）。失敗時畫面會寫原因（額度用完、逾時或模型錯誤）。`_ai.js` 把 Cloudflare 列入停用的 gemma-3-12b、llama-3.1-8b-instruct 換成 gemma-4-26b-a4b-it、llama-3.1-8b-instruct-fp8。
  - 本機（沒登入、假的 AI 回應）測過版面、辨識分行、提示、批改、鎖定、換題、縮小還原、1366×768、手機寬度；**真的 AI、真的瀏覽器全螢幕、Wacom 實機都還沒測**。
  - **要按的全部移進黃框（2027-01-01，使用者實機用 Wacom：只對應黃框時筆點不到右欄；`?v=20270101a`）**：黃框第一排是畫筆工具，第二排 `.tw-row` 是最後答案、給我提示、舉個例子、還是不懂、完整解答、批改我的算式、上一題／下一題；辨識結果（要逐行訂正）也改放黃框內手寫區下方，可按「✕ 收起辨識結果」。右欄只顯示 AI 的提示、解答、批改（題目太長時也放右欄），回答超出畫面會自動捲到「🤖 AI 老師」。黃框位置和大小沒變，Wacom 不用重設。**之後右欄不要放要點的東西。** 本機（沒登入、假的 AI）測過 1920×1080、1536×864、1366×768、手機寬度。
  - **錯題重新練習改成單題確認（2027-01-01 使用者要求，取代「交卷前全部鎖住」；`?v=20270101b`）**：某一題填好最後答案、寫了算式（或上傳照片）後按「🤖 批改我的算式」＝確認這一題：答案鎖住、記成第一次的答案（`S.conf[題]`），馬上顯示對錯＋正確算式＋AI 分析，之後才能要提示、例子、完整解答。沒填答案或沒算式就不確認。全部做完按「✅ 確認交卷」（全螢幕黃框裡全部確認完會出現「✅ 全部做完，計分」）才一起計分，沒先批改的題也照樣算；之後訂正、送出成績、記點規則不變。一般畫面的批改按鈕一樣。AI 批改每台裝置每天上限 20 → 40 次。計時仍到交卷才停（包含看批改的時間）。本機（沒登入、假的 AI）b10 整份跑過：確認、重新整理、交卷 10/11、訂正、送出、重新作答；真的 AI、點數後端沒測。
  - **批改、提示改用 Claude（2027-01-01 使用者要求；`?v=20270101c`）**：使用者實測時 Gemini 回 503、`gemini-2.5-flash` 回 404。`functions/_ai.js` 的 `runAI` 加 `claude:true`（check-work 的批改和提示才加；辨識、ask-math 沒加），有 Secret `ANTHROPIC_API_KEY` 就先用 Claude（`claude-opus-5-6`，Variables `CLAUDE_MODEL` 可換），失敗才用 Workers AI → Gemini；回答下面寫是哪個 AI 回答的。Gemini 備用模型換成 `gemini-3.6-flash`、`gemini-3.5-flash-lite`（`work-check.js` 也換）。用假回應測過各種失敗情況，**真的 Claude 要家長設好金鑰才能測**，步驟在 CLOUDFLARE-SETUP.md 第十節。
  - **💬 追問（2027-01-01 使用者要求；`?v=20270101d`）**：AI 批改、提示、例子、完整解答顯示後，黃框第三排出現「💬 追問」輸入框（一般畫面接在批改結果下面），可以一直接著問，回答接在右欄下面、自動捲到最新的那一題。`check-work` 新增 `mode:'ask'`（帶題目、算式、第一則批改＋最近對話；先用 Claude、effort low）；還沒公開答案的提示追問時不說最後答案。每台裝置每天 40 次；對話不存檔，按別的按鈕或重新批改就重新開始。黃框位置大小沒變。只用假回應測過，真的 AI 沒測。
  - **全部先用免費 AI（2027-01-01 使用者最後決定，取代上面兩條的「先用 Claude」；`?v=20270101e`）**：批改、提示、舉例、還是不懂、追問都先用免費 AI（Workers AI → Gemini），都失敗才用 Claude（`runAI` 的 `claude:'last'`）。回答下面會寫「由免費 AI（…）回答」或「由 Claude 回答」。
  - **✏️ 訂正這一題（2027-01-01 使用者要求：批改完馬上訂正、換空白手寫區、保留第一次算式；`?v=20270101f`）**：確認後答錯的題，手寫區工具列出現「✏️ 訂正這一題」→ 第一次的手寫和照片收進 `winnerFirst:<頁面>:<題>`（`pad._archive`）、換空白手寫區、清空錯的答案格；「👀 看第一次」切換對照。「🤖 批改我的訂正」先判斷對錯再請 AI 分析，不限次數。分數只看第一次的答案 `S.one[題]`；`S.fixing[題]`＝按過訂正；交卷後已訂正好的題不用再做，全部對了進 ready，黃框也會出現「📤 送出成績」。計時在看已批改的題或訂正時暫停（顯示 ⏸）。以前確認過的舊紀錄打開時會自動補上 `S.one`。只用假的 AI 測過。
  - **最後答案可以不填＋黃框小鍵盤（2027-01-01 使用者要求，`?v=20270101g`）**：答案格空白時按批改 → `/api/check-work` `mode:'final'`（只用免費 AI，不給它正解）從算式抄出最後答案填進格子。第一次作答要孩子看過、按「✅ 答案沒錯，批改」才確認（AI 可能看錯字，分數只算這一次）；訂正時讀到的答案對就直接批改，不對才請孩子檢查。全螢幕時點答案格會出現黃框裡的小鍵盤（`keypad()`：數字、√、±、逗號或 A～D），並用 `inputmode=none` 關掉系統的螢幕鍵盤（Windows 的會不會跳出來網頁控制不了）；「打文字」的題照舊用系統鍵盤。只用假的 AI 測過。
  - **移除「🔎 辨識整理」（2027-01-01 使用者要求，`?v=20270101h`）**：按鈕、逐行訂正、📝 打字版、寫完 2 秒的背景辨識（會用掉免費 AI 額度）都從 `exam.js`／`exam.css` 拿掉，批改、提示、追問一律直接看手寫圖；上面關於辨識整理的紀錄只當歷史。後端 `ocr`／`ocr1`／`page` 還留著但沒有頁面在用；要找回前端看 commit `203e1ad`。裝置裡舊的 `winnerLines:` 資料沒有刪，也不再使用。

  - **手寫工具和段考題庫一樣（2027-01-02 使用者要求；`exam.js`／`exam.css?v=20270102a`）**：✏️ 筆、✎ 草稿筆、🖍 塗鴉筆、⬚ 轉正式、🔴 紅筆（原本就有，AI 看得到）、🧽 橡皮擦、↶ 復原、🗑 清除（可復原）、＋ 加長（寫到底也會自動加長）、🔁 重寫訂正、▶ 重播、⬇ 下載過程。草稿、塗鴉、重寫前的舊算式不送 AI（`pad._work()`）；只有草稿時不能批改。原本的「✏️ 訂正這一題」「👀 看第一次」照舊。
    - 存檔從整張 PNG 改成筆跡（`ink()`，`winnerPad:` 存 `{bg,bd,s,h}`）；以前存的 PNG 打開時當底圖 `bg`，不會不見，但舊圖不能重播、不能框選。第一次的算式 `winnerFirst:` 仍存圖片。
    - 本機用假名字 ZZTEST、假的 AI 測過全部工具、舊 PNG、批改→訂正、1920／1366／375 寬；真的 AI、Wacom、iPad 沒測。
- **錯題複習區加自然科（2027-01-02）**：程式和做法在 exam-bank 的 CLAUDE.md；首頁 `index.html` 只改 `review.js?v=20270102e` 和提示文字。

- **段考題庫數學頁也用同一套手寫框（2027-01-02）**：前端在 exam-bank `scratchpad.js`（版面 `size()` 和 `exam.js` 要一致，Wacom 對應才能共用）。`check-work` 新增 tutor `kind:'full'`（AI 寫完整解答）、`fig`／`hand`（圖上方是題目附圖、紅線下是手寫）、final 的 slots 上限 4→8、沒有 `work` 時不印「正確算式」；`work-check` 新增 `fig`、`claude:true`（免費的都失敗才用 Claude）。贏家頁的呼叫不變。

## 贏家習作：試卷詳解附上原始試卷照片（2027-01-01，使用者要求）

- 6 份試題卷的「📄 試卷詳解」分頁上方多「📎 附件：原始試卷照片」縮圖，點一下在頁面上放大（上一張／下一張、＋－ 縮放、Esc 關閉；`exam.js` 最後一段、`exam.css` 的 `.orig`／`.ov`，版本 `20270101i`）。錯題重新練習分頁不放（照片上有答案）。
- **照片檔一律放 Private 的 `textbook-review/img/winner/<page>-N.jpg`，不要放進這個 repo**（這個 repo 是公開的，照片上有孩子姓名、分數）。頁面用 `/textbook-review/img/winner/…` 讀，只有 bmlearn（要登入）看得到。讀不到時縮圖下寫「照片讀不到」。
- 新增試題卷時：照片放到上面那個資料夾，資料檔 `EXAM` 加 `'photos': [('bm-xx-1.jpg', '第 1 頁'), …]`，再跑 `build_exam.py`。先推 textbook-review、再推這個 repo，才會一起部署。
- 照片是從當時的對話紀錄取回的（1280×1706，使用者貼上時就已縮過）；自然週考 10 只有第 1 頁。

## 單字測驗做到一半也出現在每日紀錄（2027-01-02 使用者要求）

- 單字區（國中2000字、LaLa、WORD UP）的單元測驗、圖解單字三種測驗、單字配對：按「💾 暫存」或離開頁面時，記一筆「⏳ 未完成 15 / 33（45%）」。百分比是**已作答題數**，不是答對率（不洩漏對錯）。沒有多做就不重複記；TEST／PARENT 不記；不給點。
- 共用程式在 english-quiz `vocab/match.js` 的 `VPart.track(取得進度的函式)`：用現有的 `Points.log`（後端 `logquiz`），mode 後面加「・未完成」，correct＝已作答、total＝全部。**後端不用改、不用重新部署**。離開頁面時用 keepalive 送（在呼叫 Points.log 的那一刻暫時包住 fetch，不用改 8 份 points.js）。
- 首頁 `progress/progress.js`：同一天同一份只顯示最新一筆，當天後來送出成績就換成正式成績；單元進度不把「・未完成」算成做過。之後別的程式讀「測驗紀錄」也要先濾掉「・未完成」。
- 版本：`gquiz.js`、`match.js`、`progress.js` 都是 `?v=20270102a`。文法、聽力、寫作、看影片、每週測驗、段考題庫沒有加（使用者只說單字）。
- 測試：本機假後端＋假名字 ZZTEST（暫存、離開頁面、重複、配對、圖解單字、做完後取代、跨天、家長不記、文法不受影響）；真的後端、手機沒測。

## 錯題複習區（2027-01-02）
- 首頁右上角「📕 錯題複習」連到 `/exam-bank/review.html`，`[data-review-due]` 由 `/exam-bank/review.js` 填「今天 N 題」。說明在 exam-bank 的 CLAUDE.md。**exam-bank 要先 Push，再 Push 首頁。**
