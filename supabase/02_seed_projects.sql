-- 入口頁的專案清單（可隨時在 Table Editor 修改）
-- 只有 AITC 開放學習專區，其他專案點圖卡會連到原本的活動官網
insert into public.projects (slug, name, subtitle, description, external_url, banner_url, portal_enabled, sort_order) values
('aitc', 'AI新世代未來企業人才培訓營', '自信驅動力・職場優勢力・溝通表達力',
 '學員可查詢上課堂數、下載證書、觀看線上課程，實體課可用手機掃碼報到。',
 'https://www.i-talent.com.tw/files/11-1005-306.php', 'assets/banners/aitc.jpg', true, 1),
('nhp', 'NHP卓越生命體驗營', '深沉感動 完美學習', null,
 'http://www.i-talent.com.tw/files/11-1005-340.php', 'assets/banners/nhp.jpg', false, 2),
('digital', '數位課程學習專區', '線上學習 隨選隨看', null,
 'https://www.i-talent.com.tw/files/11-1005-384.php', 'assets/banners/digital.jpg', false, 3),
('freshman', '大學新鮮人領航營', '暑假高三升大一新生限定', null,
 'https://www.ytca.org.tw/2026universitycamp.html', 'assets/banners/freshman.jpg', false, 4),
('etiquette', '兒童禮儀班', '「教養」是孩子一生的資產', null,
 'https://www.i-talent.com.tw/files/13-1005-4154.php', 'assets/banners/etiquette.jpg', false, 5),
('manager', '未來經理人培育計畫', '打造自己 成為職場MVP', null,
 'https://www.i-talent.com.tw/files/11-1005-375.php', 'assets/banners/ipro.jpg', false, 6)
on conflict (slug) do nothing;
