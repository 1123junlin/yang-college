-- =========================================================
-- 電子講義（接在 01～05 之後執行）
-- PDF 放在私有的 Storage「handouts」，只有加入該專案的學員登入後能下載，
-- 下載連結 5 分鐘後失效，網址外流也很快不能用。
-- 上傳：admin.html →「電子講義」
-- =========================================================

create table if not exists public.handouts (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  title         text not null,
  lecturer      text,
  file_path     text not null unique,   -- handouts bucket 內的路徑，例如 aitc/xxxx.pdf
  file_size     bigint,
  sort_order    int not null default 0,
  is_published  boolean not null default true,
  created_at    timestamptz not null default now()
);

alter table public.handouts enable row level security;
revoke all on public.handouts from anon;

drop policy if exists handouts_read on public.handouts;
create policy handouts_read on public.handouts
  for select to authenticated
  using ((is_published and public.is_enrolled(project_id)) or public.is_admin());
drop policy if exists handouts_admin on public.handouts;
create policy handouts_admin on public.handouts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 私有儲存空間（單檔上限 50MB、只收 PDF）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('handouts', 'handouts', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;

-- 學員：只能下載「自己有加入的專案」且已上架的講義
drop policy if exists "handout files read enrolled" on storage.objects;
create policy "handout files read enrolled" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'handouts' and exists (
      select 1 from public.handouts h
      where h.file_path = storage.objects.name and h.is_published and public.is_enrolled(h.project_id)
    )
  );

drop policy if exists "handout files admin" on storage.objects;
create policy "handout files admin" on storage.objects
  for all to authenticated
  using (bucket_id = 'handouts' and public.is_admin())
  with check (bucket_id = 'handouts' and public.is_admin());
