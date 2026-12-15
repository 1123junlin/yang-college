# 學員學習平台（yang-college.com）架設步驟

架構：**GitHub Pages（網頁）＋ Supabase（登入、資料庫、證書檔案）**

- 網頁本身只有畫面，不存任何學員資料
- 學員資料都放在 Supabase，由資料庫的 RLS 權限保證「每個學員只看得到自己的資料」
- 沒填 Supabase 設定時是**示範模式**，可以先看畫面

```
index.html            入口頁（專案圖卡）＋學員專區＋掃碼報到頁
admin.html            行政後台：開放報到、投影 QR Code、手動補登、新增場次
reset.html            首次開通／忘記密碼時設定密碼
assets/banners/       入口頁圖卡
assets/vendor/        supabase-js、QR Code 產生器（放在自己網站，不依賴外部 CDN）
assets/config.js      網站設定（Supabase 網址與金鑰、客服資訊）
assets/app.js         程式
assets/app.css        樣式（主色：藍紫漸層＋綠色 #ADC958）
supabase/01_schema.sql        資料表＋權限（執行一次）
supabase/02_seed_projects.sql 入口頁的專案清單
supabase/03_admin_snippets.sql 行政常用指令（加學員、登記出席、發證書…）
supabase/04_checkin.sql       手機掃碼報到（執行一次）
supabase/05_phone_login.sql   手機號碼登入（密碼＝身分證字號）＋輸入手機報到（執行一次）
supabase/06_handouts.sql      電子講義（執行一次）
supabase/07_public_info.sql   課程首頁公開資訊：課程表、最新消息（執行一次）
supabase/08_course_content.sql 課程上架：宣傳圖片、行銷文案、報名連結、講師頭銜、地點（執行一次）
supabase/09_payments.sql      繳費紀錄、課程費用、助教帳號（執行一次）
supabase/10_checkin_regions.sql 多地同時開課：同一堂課只能報到一次（執行一次）
supabase/11_student_edit.sql  後台修改學員資料（含改手機帳號、重設密碼）（執行一次）
assets/demo-data.js           示範模式的測試帳號、課程表（正式上線後不會用到）
CNAME                 自訂網域 yang-college.com
```

---

## 一、建立 Supabase 專案（約 10 分鐘）

1. 到 https://supabase.com 註冊，建立新專案
   - Region 選 **Northeast Asia (Tokyo)** 或 **Southeast Asia (Singapore)**，台灣連線比較快
   - 資料庫密碼請存在密碼管理器
2. 左側 **SQL Editor** → New query → 貼上 `supabase/01_schema.sql` 全部內容 → Run
3. 依序貼上 `02_seed_projects.sql`、`04_checkin.sql`、`05_phone_login.sql`、`06_handouts.sql`、`07_public_info.sql`、`08_course_content.sql`、`09_payments.sql`、`10_checkin_regions.sql`、`11_student_edit.sql` → 各按一次 Run
4. **Authentication → Sign In / Providers**
   - Email：開啟
   - **關閉「Allow new users to sign up」**（帳號只能由行政開通，外人不能自己註冊）
5. **Authentication → URL Configuration**
   - Site URL：`https://yang-college.com`
   - Redirect URLs 加入：`https://yang-college.com/reset.html`
6. **Authentication → Emails（信件範本）**：把「Invite user」「Reset password」的信改成中文（選用）
7. **Project Settings → API**：複製 `Project URL` 和 `anon public` key

> ⚠️ 只複製 **anon** key。`service_role` key 擁有全部權限，絕對不能放進網頁或 GitHub。

## 二、填入設定

打開 `assets/config.js`，填入：

```js
SUPABASE_URL: 'https://xxxxxxxx.supabase.co',
SUPABASE_ANON_KEY: 'eyJhbGciOi...',
```

`SITE_NAME`（網站名稱）也可以在這裡改。

## 三、上傳到 GitHub Pages ＋ 綁定網域

1. GitHub 建立新 repo（例如 `yang-college`），把整個資料夾上傳
2. repo → Settings → Pages → Source 選 `main` 分支、根目錄
3. Custom domain 填 `yang-college.com`，勾選 **Enforce HTTPS**
4. 到網域商的 DNS 設定：
   - `A` 紀錄（@）指向：`185.199.108.153`、`185.199.109.153`、`185.199.110.153`、`185.199.111.153`
   - `CNAME` 紀錄（www）指向：`你的帳號.github.io`

## 四、開通第一個管理員（你自己）

1. Supabase → Authentication → Users → **Add user** → Create new user，輸入你的 Email 和密碼，勾選 Auto Confirm
2. SQL Editor 執行 `03_admin_snippets.sql` 的第 ① 段（把 email 換成你的）
3. 用這組 Email／密碼登入 admin.html（學員帳號若被設為管理員，也可以直接用手機號碼登入後台）

## 學員帳號

- **帳號＝手機號碼、密碼＝身分證字號**（大小寫都可以），學員登入後可在「個人資料」自行改密碼
- 新增學員：admin.html →「學員管理」，單筆輸入或 **CSV 批次匯入**（管理員、助教都能用）；可用姓名／手機查詢學員、匯出 CSV
- 修改學員資料：「學員管理」或「繳費管理」點學員 →「✏️ 編輯資料」，可改姓名、手機（＝登入帳號）、Email、學校、科系、生日、地址，也可重設密碼（需先執行 `11_student_edit.sql`）
- CSV 批次匯入：
  1. 按「下載學員匯入範本 CSV」（或用 `assets/templates/學員匯入範本.csv`）
  2. 用 Excel／Google 試算表填好：**手機、姓名**必填；新學員要填**身分證字號**（初始密碼）；Email、學校、科系、生日、地址選填
  3. 存成 CSV（「CSV」或「CSV UTF-8」都可以，Big5 也讀得懂）→ 上傳 → 預覽檢查 → 確認匯入
  4. 有問題的列會標出原因並先略過，匯入後可下載「失敗清單 CSV」修正再上傳
  - 有標題列時欄位順序不拘；姓名以「範例」開頭的列會自動略過；同一支手機已存在會更新資料；一次最多 2000 筆
- 身分證字號只以加密雜湊存在 Supabase，任何人（包含管理員）都看不到原文
- 學員忘記密碼：在「學員管理」用同一支手機重新儲存一次並填身分證字號，就會重設回身分證字號
- ⚠️ 身分證字號容易被他人得知，建議開課時提醒學員第一次登入後就改密碼

## 繳費管理與助教帳號

**課程費用**：AITC 預設應繳 **$9,800（兩年）**。要改金額：Table Editor → projects → `tuition_fee`、`fee_label`。

**助教帳號**（管理員在 admin.html →「繳費管理」最下方開通）
- 帳號＝助教手機號碼、初始密碼＝身分證字號，登入 admin.html
- 助教的後台權限**和管理員完全相同**（課程、報到、學員、繳費、講義、影片都能管理）
- 管理員只多一件事：**開通／停用助教帳號**（以及在資料庫查看繳費修改紀錄 `payment_logs`）
- 助教不能把自己或別人改成管理員，也不能重設管理員或其他助教的密碼
- 停用：同一個區塊按「停用」，帳號會變回一般學員

**每天新增報名**
1. 「學員管理」→ 填學員資料，展開「同時登記繳費」填訂金 300（選「訂金」會自動帶 300）
2. 之後繳尾款：「繳費管理」→ 點學員 →「＋ 登記繳費」→ 選「尾款」會自動帶尚欠金額

**查詢**
- 「繳費管理」可篩選：全部／尚有欠款／未繳費／已繳清，搜尋姓名或手機
- 點學員可同時看到：繳費明細（誰登記、誰修改）、已繳／尚欠、上課堂數與上課紀錄
- 匯出：繳費總表（每人一列）、繳費明細（每筆一列）

**安全**
- 繳費資料只有管理員和助教看得到，學員登入看不到、外人更看不到
- 每筆紀錄自動記錄登記人與最後修改人（無法從網頁偽造）；每次修改、刪除前的內容都保存在 `payment_logs`（只有管理員能查）

## 後台網址

每個分頁都有自己的網址，重新整理會停在同一頁，也可以加書籤：
`admin.html#/courses`（課程資訊）、`#/sessions`（場次報到）、`#/students`（學員管理）、`#/payments`（繳費管理）、`#/handouts`（電子講義）、`#/lessons`（線上課程）

## 學員下載上課紀錄

學員登入 →「上課紀錄」→「下載上課紀錄（PDF）」→ 在列印畫面選「儲存為 PDF」。
內容：姓名、學校科系、已出席堂數（與結業堂數）、每堂課的日期、時間、課程、講師、地區、報到方式。
（LINE 內建瀏覽器可能無法列印，請改用 Safari 或 Chrome 開啟。）

## 台北、台中、高雄同時開課

1. 「課程資訊」把同一堂課在各地區各建一次（課程名稱要一模一樣，地區選不同）
2. 各地工作人員到「場次報到」，上方選自己的地區（這台電腦會記住），點今天的場次 → 開放報到 → 投影模式
3. 投影畫面會顯示【地區】，避免投錯場次
4. 同一位學員、同一天、同一門課，只能在一個地區報到一次；拿別的地區 QR Code 重複報到會被擋下，手動補登也一樣

## 五、實體課手機報到

**上課當天（行政）**
1. 用電腦打開 `https://yang-college.com/admin.html`，用管理員帳號登入
2. 點今天的場次（今天的會排在最上面、綠框標示）
3. 選開放時間 → 按「開放報到」
4. 按「投影模式」，把 QR Code 投到大螢幕
5. 右邊名單會即時更新；沒帶手機的學員可按「手動報到」補登
6. 課程開始後按「結束報到」（或時間到自動關閉）

**學員**
1. 打開手機相機掃 QR Code
2. 輸入手機號碼 → 按「報到」（已登入的學員會直接完成，不用輸入）
3. 看到綠色「報到成功」＋即時跳動的時鐘，就完成了

**防代簽**
- QR Code 每 20 秒自動更換，舊的 2 分鐘後失效，拍照傳給沒到的人很快就不能用
- 只有開放報到的時段能報到，只有加入該專案的學員能報到
- 報到成功畫面有即時跳動的時鐘，工作人員可以抽查，截圖騙不過
- 上、下午兩堂課是兩個場次，要分別開放報到

## 六、日常行政作業

| 要做的事 | 怎麼做 |
|---|---|
| 新增學員 | Authentication → Users → Invite user（學員收信自己設定密碼）→ 執行 ② 填個資、③ 加入專案 |
| 上架課程 | admin.html →「課程資訊」→ 新增課程：宣傳圖片、行銷文案、日期時間、地點、講師與頭銜、報名連結；可隨時上架／下架 |
| 最新消息 | admin.html →「課程資訊」下方發布 |
| 登記出席 | 實體課用掃碼報到；直播課或補登可在 admin.html 按「手動報到」，大量補登用 ⑤ |
| 發證書 | Storage → certificates → 建立「學員 user id」資料夾 → 上傳 PDF → 執行 ⑥ |
| 上架影片 | admin.html →「線上課程」貼上影片網址 |
| 上傳講義 | admin.html →「電子講義」選 PDF 上傳（可一次多份） |
| 結業堂數 | Table Editor → projects → aitc 那一列的 `required_sessions` 填數字 |

學員很多時，可以在 Table Editor 用 **Import data from CSV** 一次匯入。

## 安全設計重點

- **學員只能讀自己的資料**：權限寫在資料庫層（RLS），就算有人改網址或改程式也拿不到別人的資料
- **學員不能自己改個資**：避免帳號被盜時資料被竄改；要改資料請聯絡行政
- **未登入的訪客**只能看到專案清單
- **證書 PDF 放私有空間**，下載連結 60 秒後失效
- **個資遮罩顯示**：手機、生日、地址預設遮蔽，要按按鈕才顯示
- **閒置 30 分鐘自動登出**（config.js 可調整）
- **不開放自行註冊**，帳號由行政開通
- 網頁設定 `noindex`，不會被 Google 收錄

## 上線前檢查

- [ ] Supabase 已關閉 Allow new users to sign up
- [ ] config.js 裡放的是 anon key，不是 service_role key
- [ ] 用兩個測試學員帳號互相確認：A 登入看不到 B 的資料
- [ ] 管理員帳號開啟 MFA（Authentication → MFA）
- [ ] 隱私權政策有寫明個資的蒐集目的、利用期間與聯絡窗口（個資法第 8 條告知義務）
- [ ] 影片：YouTube 內嵌播放器上的標題和 YouTube 標誌一定可以點回 YouTube（YouTube 規定不能遮蓋）。要完全不能跳出，請改用 Bunny Stream 或 Vimeo 付費版，後台貼網址的方式不變

## 之後可以加的功能

- 後台直接上傳證書（現在要進 Supabase Storage）
- 證書自動產生 PDF
- 學員自行修改手機／地址（需另外寫 RPC 函式，只開放特定欄位）
