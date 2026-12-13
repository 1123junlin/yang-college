-- =========================================================
-- 專案公開首頁：課程表、最新消息（接在 01～06 之後執行）
-- 課程表、最新消息不用登入就看得到；影片、講義、上課紀錄、證書仍需登入
-- =========================================================

-- 課程詳細介紹的連結（例如原官網的課程頁）
alter table public.class_sessions add column if not exists info_url text;

-- 課程表公開：訪客只看得到上架中專案的場次，而且看不到報到密鑰
grant select (id, project_id, session_date, start_time, title, lecturer, region, session_type, info_url)
  on public.class_sessions to anon;
grant select (info_url) on public.class_sessions to authenticated;

drop policy if exists sessions_public_read on public.class_sessions;
create policy sessions_public_read on public.class_sessions
  for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.is_active));

-- 最新消息
create table if not exists public.announcements (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  title         text not null,
  url           text,
  published_on  date not null default current_date,
  is_published  boolean not null default true,
  created_at    timestamptz not null default now()
);
alter table public.announcements enable row level security;
grant select on public.announcements to anon, authenticated;

drop policy if exists announcements_read on public.announcements;
create policy announcements_read on public.announcements
  for select to anon, authenticated using (is_published or public.is_admin());
drop policy if exists announcements_admin on public.announcements;
create policy announcements_admin on public.announcements
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 範例消息（連回原官網）
insert into public.announcements (project_id, title, url, published_on)
select p.id, x.title, x.url, x.d::date
from public.projects p,
  (values
    ('【最新公告】AI新世代未來企業人才培訓營 2026年9月-2027年2月全台課程表', 'https://www.i-talent.com.tw/files/11-1005-374.php', '2026-07-10'),
    ('【公告】11/15(日)台北課程異動訊息', 'https://www.i-talent.com.tw/files/11-1005-306.php', '2026-10-27'),
    ('【學員服務】讓學長姐來為你領路', 'http://www.i-talent.com.tw/files/11-1005-388.php', '2024-03-16')
  ) as x(title, url, d)
where p.slug = 'aitc'
  and not exists (select 1 from public.announcements a where a.project_id = p.id);

-- 台北課程表（2026 秋季，取自原官網）
insert into public.class_sessions (project_id, session_date, start_time, title, lecturer, region, session_type)
select p.id, x.d::date, null, x.t, x.l, '台北', x.k
from public.projects p,
  (values
    ('2026-11-15', '創意思考與提案技巧(上)', '吳佳臻 老師｜台灣青年社會服務推展協會講師', '實務演練'),
    ('2026-11-15', '創意思考與提案技巧(下)', '吳佳臻 老師｜台灣青年社會服務推展協會講師', '實務演練'),
    ('2026-11-22', '職涯認知與實務(上)－找到自己想要的出路', '楊智為 老師｜勤智企管顧問有限公司 總經理', '大師講座'),
    ('2026-11-22', '職涯認知與實務(下)－職場存活最重要的三件事', '楊智為 老師｜勤智企管顧問有限公司 總經理', '大師講座'),
    ('2026-12-06', 'DISC性格特質分析(上)－原來我是這樣的人', '羅懿芬 老師｜卓越華人訓練團隊 執行總監', '實務演練'),
    ('2026-12-06', 'DISC性格特質分析(下)－原來我是這樣的人', '羅懿芬 老師｜卓越華人訓練團隊 執行總監', '實務演練'),
    ('2026-12-13', 'MBTI自我人格分析(上)－拒絕內耗，看見自己的優勢與內在超能力', '陳致遠 老師｜瑞星管理顧問股份有限公司 副理', '實務演練'),
    ('2026-12-13', 'MBTI自我人格分析(下)－拒絕內耗，看見自己的優勢與內在超能力', '陳致遠 老師｜瑞星管理顧問股份有限公司 副理', '實務演練'),
    ('2027-01-10', '台上表達實務技巧(上)', '王東明 老師｜京城創藝 創意行銷總監', '實務演練'),
    ('2027-01-10', '台上表達實務技巧(下)', '王東明 老師｜京城創藝 創意行銷總監', '實務演練'),
    ('2027-01-24', '表達能力理論與技巧(上)', '楊迺仁 老師｜世新大學口語傳播系 講師', '大師講座'),
    ('2027-01-24', '表達能力理論與技巧(下)', '楊迺仁 老師｜世新大學口語傳播系 講師', '大師講座'),
    ('2027-02-14', 'KPI目標管理實務(上)－掌握KPI邏輯，累積你的職場競爭力', '吳思慧 老師｜職涯財富教練', '實務演練'),
    ('2027-02-14', 'KPI目標管理實務(下)－掌握KPI邏輯，累積你的職場競爭力', '吳思慧 老師｜職涯財富教練', '實務演練')
  ) as x(d, t, l, k)
where p.slug = 'aitc'
  and not exists (select 1 from public.class_sessions c where c.project_id = p.id);
