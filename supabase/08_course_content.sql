-- =========================================================
-- 課程內容上架（接在 01～07 之後執行）
-- 管理員在 admin.html →「課程資訊」可自行上架：
--   宣傳圖片、行銷文案、報名／詳情連結、日期時間、地點、講師與頭銜
-- =========================================================

alter table public.class_sessions
  add column if not exists end_time       time,
  add column if not exists lecturer_title text,      -- 講師頭銜，例如「瑞星管理顧問 副理」
  add column if not exists venue          text,      -- 上課地點
  add column if not exists poster_url     text,      -- 宣傳圖片
  add column if not exists summary        text,      -- 一句話簡介（課程表上顯示）
  add column if not exists content        text,      -- 行銷文案（詳細頁顯示）
  add column if not exists signup_url     text,      -- 報名連結
  add column if not exists is_published   boolean not null default true;

-- 公開欄位（不含報到密鑰）
grant select (id, project_id, session_date, start_time, end_time, title, lecturer, lecturer_title, region, session_type,
              venue, poster_url, summary, content, signup_url, info_url, is_published)
  on public.class_sessions to anon, authenticated;

-- 訪客只看得到「已上架」的課程；管理員全部看得到
drop policy if exists sessions_public_read on public.class_sessions;
create policy sessions_public_read on public.class_sessions
  for select to anon, authenticated
  using (is_published and exists (select 1 from public.projects p where p.id = project_id and p.is_active));

-- 宣傳圖片：公開讀取的儲存空間（只放可公開的行銷素材，不要放個資）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "media admin write" on storage.objects;
create policy "media admin write" on storage.objects
  for all to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());
