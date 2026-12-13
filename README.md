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
CNAME                 自訂網域 yang-college.com
```

---

## 一、建立 Supabase 專案（約 10 分鐘）

1. 到 https://supabase.com 註冊，建立新專案
   - Region 選 **Northeast Asia (Tokyo)** 或 **Southeast Asia (Singapore)**，台灣連線比較快
   - 資料庫密碼請存在密碼管理器
2. 左側 **SQL Editor** → New query → 貼上 `supabase/01_schema.sql` 全部內容 → Run
3. 依序貼上 `supabase/02_seed_projects.sql`、`supabase/04_checkin.sql` → Run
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

1. Supabase → Authentication → Users → **Invite user**，輸入你的 Email
2. 收信點連結 → 進到 reset.html 設定密碼
3. SQL Editor 執行 `03_admin_snippets.sql` 的第 ① 段（把 email 換成你的）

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
2. 沒登入過的話先登入，登入後自動完成報到
3. 看到綠色「報到成功」＋即時跳動的時鐘，就完成了

> 建議開課前通知學員「先登入一次」，現場掃碼就會一秒完成。

**防代簽**
- QR Code 每 20 秒自動更換，舊的 2 分鐘後失效，拍照傳給沒到的人很快就不能用
- 只有開放報到的時段能報到，只有加入該專案的學員能報到
- 報到成功畫面有即時跳動的時鐘，工作人員可以抽查，截圖騙不過
- 上、下午兩堂課是兩個場次，要分別開放報到

## 六、日常行政作業

| 要做的事 | 怎麼做 |
|---|---|
| 新增學員 | Authentication → Users → Invite user（學員收信自己設定密碼）→ 執行 ② 填個資、③ 加入專案 |
| 新增課程場次 | admin.html 下方「新增場次」，或執行 ④ |
| 登記出席 | 實體課用掃碼報到；直播課或補登可在 admin.html 按「手動報到」，大量補登用 ⑤ |
| 發證書 | Storage → certificates → 建立「學員 user id」資料夾 → 上傳 PDF → 執行 ⑥ |
| 上架影片 | 執行 ⑦，或在 Table Editor → lessons 新增 |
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
- [ ] 影片如果用 YouTube「不公開」：知道網址的人還是能看。需要更嚴格的話，改用 Vimeo（可限制只能在 yang-college.com 播放）

## 之後可以加的功能

- 後台直接上傳證書（現在要進 Supabase Storage）
- 證書自動產生 PDF
- 學員自行修改手機／地址（需另外寫 RPC 函式，只開放特定欄位）
