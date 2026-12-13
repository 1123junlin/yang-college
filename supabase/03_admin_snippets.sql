-- =========================================================
-- 行政常用指令（在 SQL Editor 執行，不受 RLS 限制）
-- 每次只複製需要的那一段，改好 email／日期再執行
-- =========================================================

-- ① 把某位學員設為管理員（第一次架站時對自己做一次）
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');

-- ①-b 讓「手機號碼登入的學員帳號」也能登入後台上架課程
update public.profiles set role = 'admin' where login_phone = '0911433360';

-- ② 填寫學員個資（帳號要先在 Authentication → Users → Invite 建立）
update public.profiles set
  full_name  = '王小明',
  phone      = '0912345678',
  department = '資訊管理系',
  address    = '台北市大安區…',
  birthday   = '2004-05-20'
where id = (select id from auth.users where email = 'student@example.com');

-- ③ 讓學員加入 AITC 專案
insert into public.enrollments (user_id, project_id, student_no)
select u.id, p.id, 'AITC-2026-001'
from auth.users u, public.projects p
where u.email = 'student@example.com' and p.slug = 'aitc'
on conflict do nothing;

-- ④ 新增一堂課程場次
insert into public.class_sessions (project_id, session_date, title, lecturer, region, session_type)
select id, '2026-12-13', 'MBTI自我人格分析(上)', '陳致遠 老師', '台北', '實務演練'
from public.projects where slug = 'aitc';

-- ⑤ 一次登記多位學員出席某堂課（把 email 換成當天簽到名單）
insert into public.attendance (session_id, user_id, attended_via)
select s.id, u.id, '現場'
from public.class_sessions s
join public.projects p on p.id = s.project_id and p.slug = 'aitc'
join auth.users u on u.email in ('a@example.com', 'b@example.com', 'c@example.com')
where s.session_date = '2026-12-13' and s.title = 'MBTI自我人格分析(上)'
on conflict do nothing;

-- ⑥ 發證書：先到 Storage → certificates 建立「學員 user id」資料夾並上傳 PDF，
--    再執行這段登記（file_path = 學員id/檔名.pdf）
insert into public.certificates (user_id, project_id, title, file_path)
select u.id, p.id, '2026 AI新世代未來企業人才培訓營 研修證書', u.id || '/aitc-2026.pdf'
from auth.users u, public.projects p
where u.email = 'student@example.com' and p.slug = 'aitc';

-- ⑦ 新增線上課程影片
insert into public.lessons (project_id, title, description, video_url, duration_min, sort_order)
select id, 'AI學習與應用實務(上)', '鍾婷 老師', 'https://www.youtube.com/watch?v=影片ID', 90, 1
from public.projects where slug = 'aitc';

-- ⑧ 查某位學員的堂數
select u.email, count(a.*) as 堂數
from auth.users u
left join public.attendance a on a.user_id = u.id
where u.email = 'student@example.com'
group by u.email;
