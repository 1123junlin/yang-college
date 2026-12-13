-- =========================================================
-- 學員學習平台 yang-college.com — 資料表與權限（RLS）
-- 在 Supabase 後台 → SQL Editor 貼上整份執行一次即可
-- =========================================================

-- ---------- 1. 資料表 ----------

-- 專案（入口頁的各個課程專案）
create table if not exists public.projects (
  id                uuid primary key default gen_random_uuid(),
  slug              text unique not null,          -- 網址代號，例如 aitc
  name              text not null,
  subtitle          text,
  description       text,
  external_url      text,                          -- 沒開學習專區的專案，連到原本官網
  banner_url        text,                          -- 入口頁圖卡（例如 assets/banners/aitc.jpg）
  portal_enabled    boolean not null default false,-- 是否開放學員登入專區
  required_sessions int,                           -- 結業需要的堂數（可留空）
  sort_order        int not null default 0,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now()
);

-- 學員個資（一個登入帳號對應一筆）
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  phone       text,
  department  text,          -- 科系
  address     text,
  birthday    date,
  role        text not null default 'student' check (role in ('student','admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 學員加入哪些專案
create table if not exists public.enrollments (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  project_id  uuid not null references public.projects(id) on delete cascade,
  student_no  text,                                -- 學號／梯次編號
  status      text not null default 'active' check (status in ('active','paused','completed')),
  enrolled_at date not null default current_date,
  primary key (user_id, project_id)
);

-- 課程場次
create table if not exists public.class_sessions (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  session_date  date not null,
  title         text not null,
  lecturer      text,
  region        text,          -- 台北／台中／高雄／線上直播
  session_type  text,          -- 實務演練／大師講座…
  created_at    timestamptz not null default now()
);
create index if not exists class_sessions_project_idx on public.class_sessions(project_id, session_date);

-- 出席紀錄（= 上課堂數）
create table if not exists public.attendance (
  session_id   uuid not null references public.class_sessions(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  attended_via text not null default '現場' check (attended_via in ('現場','直播','補課')),
  checked_at   timestamptz not null default now(),
  primary key (session_id, user_id)
);
create index if not exists attendance_user_idx on public.attendance(user_id);

-- 證書（PDF 檔放在私有的 Storage：certificates/{學員 user id}/檔名.pdf）
create table if not exists public.certificates (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  project_id  uuid not null references public.projects(id) on delete cascade,
  title       text not null,
  issued_on   date not null default current_date,
  file_path   text not null,
  created_at  timestamptz not null default now()
);

-- 線上課程影片
create table if not exists public.lessons (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  title         text not null,
  description   text,
  video_url     text not null,     -- YouTube／Vimeo 網址
  duration_min  int,
  sort_order    int not null default 0,
  is_published  boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ---------- 2. 判斷身分用的函式 ----------

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_enrolled(p_project uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.enrollments
    where user_id = auth.uid() and project_id = p_project and status <> 'paused'
  );
$$;

-- 新帳號建立時，自動建立一筆空白個資
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------- 3. 開啟 RLS（列層級權限）----------

alter table public.projects       enable row level security;
alter table public.profiles       enable row level security;
alter table public.enrollments    enable row level security;
alter table public.class_sessions enable row level security;
alter table public.attendance     enable row level security;
alter table public.certificates   enable row level security;
alter table public.lessons        enable row level security;

-- 未登入的訪客只能讀「專案清單」，其他表一律拿不到
revoke all on public.profiles, public.enrollments, public.class_sessions,
              public.attendance, public.certificates, public.lessons from anon;

-- projects：大家都看得到上架中的專案；管理員可全部管理
drop policy if exists projects_read on public.projects;
create policy projects_read on public.projects
  for select to anon, authenticated using (is_active or public.is_admin());
drop policy if exists projects_admin on public.projects;
create policy projects_admin on public.projects
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- profiles：學員只能「讀」自己的那一筆，不能自己改（改資料請找行政）
drop policy if exists profiles_read_own on public.profiles;
create policy profiles_read_own on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_admin on public.profiles;
create policy profiles_admin on public.profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- enrollments
drop policy if exists enroll_read_own on public.enrollments;
create policy enroll_read_own on public.enrollments
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists enroll_admin on public.enrollments;
create policy enroll_admin on public.enrollments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- class_sessions：有加入該專案的學員才看得到場次
drop policy if exists sessions_read on public.class_sessions;
create policy sessions_read on public.class_sessions
  for select to authenticated using (public.is_enrolled(project_id) or public.is_admin());
drop policy if exists sessions_admin on public.class_sessions;
create policy sessions_admin on public.class_sessions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- attendance：只看得到自己的出席紀錄
drop policy if exists attendance_read_own on public.attendance;
create policy attendance_read_own on public.attendance
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists attendance_admin on public.attendance;
create policy attendance_admin on public.attendance
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- certificates：只看得到自己的證書
drop policy if exists cert_read_own on public.certificates;
create policy cert_read_own on public.certificates
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists cert_admin on public.certificates;
create policy cert_admin on public.certificates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- lessons：有加入該專案才看得到影片
drop policy if exists lessons_read on public.lessons;
create policy lessons_read on public.lessons
  for select to authenticated
  using ((is_published and public.is_enrolled(project_id)) or public.is_admin());
drop policy if exists lessons_admin on public.lessons;
create policy lessons_admin on public.lessons
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- 4. 證書檔案的私有儲存空間 ----------

insert into storage.buckets (id, name, public)
values ('certificates', 'certificates', false)
on conflict (id) do nothing;

-- 學員只能下載 certificates/{自己的 user id}/ 底下的檔案
drop policy if exists "cert files read own" on storage.objects;
create policy "cert files read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'certificates' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "cert files admin" on storage.objects;
create policy "cert files admin" on storage.objects
  for all to authenticated
  using (bucket_id = 'certificates' and public.is_admin())
  with check (bucket_id = 'certificates' and public.is_admin());
