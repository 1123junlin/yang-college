-- =========================================================
-- 繳費紀錄＋助教帳號（接在 01～08 之後執行一次）
--
-- * 繳費資料只有「管理員」和「助教」看得到，學員和外人都看不到
-- * 助教：用自己的手機號碼／身分證字號登入 admin.html，權限和管理員完全相同
-- * 管理員只多一件事：開通／停用助教帳號（以及查看繳費修改紀錄 payment_logs）
-- * 每筆繳費自動記錄「誰登記、誰最後修改」，每次修改或刪除前的內容都會留在 payment_logs
-- * 課程費用：projects.tuition_fee（aitc 預設 9800，兩年）
-- =========================================================

-- ---------- 1. 助教身分 ----------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student', 'staff', 'admin'));

-- 後台人員（管理員或助教）：權限完全相同
-- 01～08 所有「管理員才能做」的權限都是用 is_admin() 判斷，
-- 這裡把 is_admin() 改成「管理員或助教」，助教就自動擁有全部後台權限
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'staff'));
$$;
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin();
$$;
-- 只有「管理員」本人：控管助教帳號用
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- 身分（role）只有管理員能改：避免助教把自己或別人升成管理員
create or replace function public._profiles_role_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_owner() then return new; end if;   -- SQL Editor 或管理員
  if tg_op = 'INSERT' and new.role <> 'student' then raise exception 'FORBIDDEN'; end if;
  if tg_op = 'UPDATE' and new.role is distinct from old.role then raise exception 'FORBIDDEN'; end if;
  return new;
end;
$$;
drop trigger if exists profiles_role_guard on public.profiles;
create trigger profiles_role_guard before insert or update on public.profiles
  for each row execute function public._profiles_role_guard();

-- 目前登入者的身分（後台用來決定顯示哪些功能）
create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

-- 助教需要讀學員名單、出席紀錄（只能讀，不能改）
drop policy if exists profiles_staff_read on public.profiles;
create policy profiles_staff_read on public.profiles
  for select to authenticated using (public.is_staff());
drop policy if exists enroll_staff_read on public.enrollments;
create policy enroll_staff_read on public.enrollments
  for select to authenticated using (public.is_staff());
drop policy if exists sessions_staff_read on public.class_sessions;
create policy sessions_staff_read on public.class_sessions
  for select to authenticated using (public.is_staff());
drop policy if exists attendance_staff_read on public.attendance;
create policy attendance_staff_read on public.attendance
  for select to authenticated using (public.is_staff());

-- ---------- 2. 課程費用 ----------
alter table public.projects
  add column if not exists tuition_fee int,     -- 應繳金額（元）
  add column if not exists fee_label   text;    -- 費用說明，例如「兩年」
update public.projects set tuition_fee = 9800, fee_label = '兩年'
where slug = 'aitc' and tuition_fee is null;

-- ---------- 3. 繳費紀錄 ----------
create table if not exists public.payments (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  project_id    uuid not null references public.projects(id) on delete cascade,
  item          text not null default '訂金' check (item in ('訂金', '尾款', '全額', '其他')),
  amount        int  not null check (amount > 0),
  paid_on       date not null default current_date,
  method        text not null default '匯款' check (method in ('匯款', '現金', '刷卡', '其他')),
  account_last5 text,                                 -- 匯款帳號後五碼
  note          text,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_by    uuid references public.profiles(id) on delete set null,
  updated_at    timestamptz
);
create index if not exists payments_project_idx on public.payments(project_id, user_id);

-- 自動填「誰登記、誰修改」，不能從網頁偽造
create or replace function public._payments_stamp()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
    new.created_at := now();
    new.updated_by := null; new.updated_at := null;
  else
    new.created_by := old.created_by; new.created_at := old.created_at;
    new.updated_by := auth.uid(); new.updated_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists payments_stamp on public.payments;
create trigger payments_stamp before insert or update on public.payments
  for each row execute function public._payments_stamp();

-- 修改／刪除前的內容留底（只有管理員看得到）
create table if not exists public.payment_logs (
  id          bigint generated always as identity primary key,
  payment_id  uuid not null,
  action      text not null,          -- UPDATE / DELETE
  old_row     jsonb not null,
  new_row     jsonb,
  changed_by  uuid,
  changed_at  timestamptz not null default now()
);
create or replace function public._payments_log()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.payment_logs (payment_id, action, old_row, new_row, changed_by)
  values (old.id, tg_op, to_jsonb(old), case when tg_op = 'UPDATE' then to_jsonb(new) end, auth.uid());
  return null;
end;
$$;
drop trigger if exists payments_log on public.payments;
create trigger payments_log after update or delete on public.payments
  for each row execute function public._payments_log();

alter table public.payments     enable row level security;
alter table public.payment_logs enable row level security;
revoke all on public.payments, public.payment_logs from anon;

-- 管理員、助教：看、新增、修改、刪除
drop policy if exists payments_staff_read on public.payments;
create policy payments_staff_read on public.payments
  for select to authenticated using (public.is_staff());
drop policy if exists payments_staff_insert on public.payments;
create policy payments_staff_insert on public.payments
  for insert to authenticated with check (public.is_staff());
drop policy if exists payments_staff_update on public.payments;
create policy payments_staff_update on public.payments
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists payments_admin_delete on public.payments;
create policy payments_admin_delete on public.payments
  for delete to authenticated using (public.is_staff());

drop policy if exists payment_logs_admin_read on public.payment_logs;
create policy payment_logs_admin_read on public.payment_logs
  for select to authenticated using (public.is_owner());

-- ---------- 4. 新增／更新學員 ----------
-- （與 05_phone_login.sql 相同，只多一條：助教不能重設管理員或其他助教的密碼）
create or replace function public.admin_upsert_student(
  p_phone        text,
  p_national_id  text,
  p_full_name    text,
  p_email        text default null,
  p_school       text default null,
  p_department   text default null,
  p_birthday     date default null,
  p_address      text default null,
  p_project_slug text default 'aitc',
  p_student_no   text default null
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  v_phone text := public._norm_phone(p_phone);
  v_pw    text := upper(trim(coalesce(p_national_id, '')));
  v_login text;
  v_uid   uuid;
  v_new   boolean := false;
  v_pid   uuid;
begin
  if auth.uid() is not null and not public.is_staff() then raise exception 'FORBIDDEN'; end if;
  if v_phone !~ '^09\d{8}$' then raise exception 'BAD_PHONE: %', p_phone; end if;
  if v_pw <> '' and v_pw !~ '^[A-Z][0-9A-D]\d{8}$' then raise exception 'BAD_NATIONAL_ID'; end if;
  if coalesce(trim(p_full_name), '') = '' then raise exception 'NAME_REQUIRED'; end if;

  v_login := v_phone || '@' || public._login_domain();
  select id into v_uid from auth.users where email = v_login;

  -- 助教不能透過這裡重設管理員或其他助教的密碼
  if v_uid is not null and v_pw <> '' and not public.is_owner()
     and exists (select 1 from public.profiles where id = v_uid and role in ('admin', 'staff')) then
    raise exception 'FORBIDDEN';
  end if;

  if v_uid is null then
    if v_pw = '' then raise exception 'NATIONAL_ID_REQUIRED'; end if;
    v_uid := gen_random_uuid(); v_new := true;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_login,
            extensions.crypt(v_pw, extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}', json_build_object('full_name', p_full_name)::jsonb,
            now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, v_uid::text,
            json_build_object('sub', v_uid::text, 'email', v_login, 'email_verified', true)::jsonb,
            'email', now(), now(), now());
  elsif v_pw <> '' then
    update auth.users set encrypted_password = extensions.crypt(v_pw, extensions.gen_salt('bf')), updated_at = now()
    where id = v_uid;
  end if;

  insert into public.profiles (id, full_name) values (v_uid, p_full_name) on conflict (id) do nothing;
  update public.profiles set
    full_name   = p_full_name,
    login_phone = v_phone,
    phone       = v_phone,
    email       = coalesce(nullif(trim(p_email), ''), email),
    school      = coalesce(nullif(trim(p_school), ''), school),
    department  = coalesce(nullif(trim(p_department), ''), department),
    birthday    = coalesce(p_birthday, birthday),
    address     = coalesce(nullif(trim(p_address), ''), address)
  where id = v_uid;

  if p_project_slug is not null then
    select id into v_pid from public.projects where slug = p_project_slug;
    if v_pid is null then raise exception 'PROJECT_NOT_FOUND: %', p_project_slug; end if;
    insert into public.enrollments (user_id, project_id, student_no)
    values (v_uid, v_pid, nullif(trim(p_student_no), ''))
    on conflict (user_id, project_id) do update
      set student_no = coalesce(excluded.student_no, public.enrollments.student_no), status = 'active';
  end if;

  return json_build_object('user_id', v_uid, 'created', v_new, 'phone', v_phone);
end;
$$;

-- ---------- 5. 管理員：開通／停用助教帳號 ----------
-- 帳號＝手機號碼、初始密碼＝身分證字號（和學員一樣，登入後可改密碼）
create or replace function public.admin_set_staff(
  p_phone       text,
  p_full_name   text,
  p_national_id text default null,
  p_enable      boolean default true
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  v_phone text := public._norm_phone(p_phone);
  v_uid   uuid;
  v_role  text;
begin
  if auth.uid() is not null and not public.is_owner() then raise exception 'FORBIDDEN'; end if;
  select id, role into v_uid, v_role from public.profiles where login_phone = v_phone;
  if v_role = 'admin' then raise exception 'IS_ADMIN'; end if;

  if p_enable then
    perform public.admin_upsert_student(v_phone, p_national_id, p_full_name, null, null, null, null, null, null, null);
    update public.profiles set role = 'staff' where login_phone = v_phone returning id into v_uid;
  else
    if v_uid is null then raise exception 'PHONE_NOT_FOUND'; end if;
    update public.profiles set role = 'student' where id = v_uid;
  end if;
  return json_build_object('user_id', v_uid, 'enabled', p_enable);
end;
$$;

-- 助教清單（管理員用）
create or replace function public.admin_list_staff()
returns table (user_id uuid, full_name text, phone text, role text)
language sql stable security definer set search_path = public as $$
  select id, full_name, login_phone, role from public.profiles
  where role in ('admin', 'staff') and public.is_owner()
  order by role, full_name;
$$;

revoke all on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated;
revoke all on function public.admin_upsert_student(text, text, text, text, text, text, date, text, text, text) from public, anon;
grant execute on function public.admin_upsert_student(text, text, text, text, text, text, date, text, text, text) to authenticated;
revoke all on function public.admin_set_staff(text, text, text, boolean) from public, anon;
grant execute on function public.admin_set_staff(text, text, text, boolean) to authenticated;
revoke all on function public.admin_list_staff() from public, anon;
grant execute on function public.admin_list_staff() to authenticated;
