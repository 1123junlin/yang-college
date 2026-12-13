-- =========================================================
-- 手機號碼登入＋手機號碼報到（接在 01～04 之後執行）
--
-- 登入：帳號＝手機號碼、密碼＝身分證字號（學員登入後可自行修改密碼）
--   * Supabase 的手機登入要另外串簡訊商，所以這裡把手機號碼轉成
--     一個內部用的 Email 帳號：0911222333@student.yang-college.com
--     這個 Email 只是帳號代號，不會寄信。
--   * 身分證字號只以 bcrypt 雜湊存在 auth.users，資料庫看不到原文。
--
-- 報到：現場掃 QR Code 後輸入手機號碼即可（不用密碼）
--   * 必須同時有「2 分鐘內有效的 QR 驗證碼」，人不在現場拿不到
-- =========================================================

create extension if not exists pgcrypto with schema extensions;

-- 內部帳號網域（要和 assets/config.js 的 LOGIN_EMAIL_DOMAIN 一致）
create or replace function public._login_domain()
returns text language sql immutable as $$ select 'student.yang-college.com'::text $$;

-- 手機號碼統一成 09xxxxxxxx
create or replace function public._norm_phone(p text)
returns text language sql immutable as $$
  select case
    when d ~ '^8869\d{8}$' then '0' || substr(d, 4)
    when d ~ '^9\d{8}$'    then '0' || d
    else d end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x;
$$;

-- 個資欄位：學校、聯絡 Email、登入手機
alter table public.profiles
  add column if not exists school      text,
  add column if not exists email       text,
  add column if not exists login_phone text;
create unique index if not exists profiles_login_phone_key on public.profiles(login_phone);

-- ---------- 管理員：新增／更新學員 ----------
-- 在 SQL Editor 執行，或由 admin.html 的「學員管理」呼叫
create or replace function public.admin_upsert_student(
  p_phone        text,
  p_national_id  text,            -- 當作初始密碼；留空＝不改密碼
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
  -- 只有管理員或在 SQL Editor（沒有登入身分）可以執行
  if auth.uid() is not null and not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if v_phone !~ '^09\d{8}$' then raise exception 'BAD_PHONE: %', p_phone; end if;
  if v_pw <> '' and v_pw !~ '^[A-Z][0-9A-D]\d{8}$' then raise exception 'BAD_NATIONAL_ID'; end if;
  if coalesce(trim(p_full_name), '') = '' then raise exception 'NAME_REQUIRED'; end if;

  v_login := v_phone || '@' || public._login_domain();
  select id into v_uid from auth.users where email = v_login;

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

-- ---------- 現場：輸入手機號碼報到（不用登入）----------
create or replace function public.check_in_by_phone(p_session uuid, p_token text, p_phone text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  s record;
  v_uid uuid;
  v_name text;
  v_slot bigint := public._checkin_slot();
  v_ok boolean := false;
  v_rows int;
  i int;
begin
  select id, project_id, title, session_date, checkin_secret, checkin_open_until
    into s from public.class_sessions where id = p_session;
  if s.id is null then raise exception 'SESSION_NOT_FOUND'; end if;
  if s.checkin_open_until is null or s.checkin_open_until < now() then raise exception 'CHECKIN_CLOSED'; end if;
  for i in 0..5 loop
    if p_token = public._checkin_token(s.checkin_secret, v_slot - i) then v_ok := true; exit; end if;
  end loop;
  if not v_ok then raise exception 'TOKEN_EXPIRED'; end if;

  select p.id, p.full_name into v_uid, v_name
  from public.profiles p
  join public.enrollments e on e.user_id = p.id and e.project_id = s.project_id and e.status <> 'paused'
  where p.login_phone = public._norm_phone(p_phone);
  if v_uid is null then raise exception 'PHONE_NOT_FOUND'; end if;

  insert into public.attendance (session_id, user_id, attended_via)
  values (s.id, v_uid, '現場') on conflict (session_id, user_id) do nothing;
  get diagnostics v_rows = row_count;

  return json_build_object(
    'status',       case when v_rows = 1 then 'ok' else 'already' end,
    'project_slug', (select slug from public.projects where id = s.project_id),
    -- 不需登入就能呼叫，所以姓名只回傳遮蔽版（王○明）
    'full_name',    case when char_length(v_name) <= 1 then v_name
                         when char_length(v_name) = 2 then left(v_name, 1) || '○'
                         else left(v_name, 1) || repeat('○', char_length(v_name) - 2) || right(v_name, 1) end,
    'title',        s.title,
    'session_date', s.session_date,
    'checked_at',   (select checked_at from public.attendance where session_id = s.id and user_id = v_uid),
    'total',        (select count(*) from public.attendance a join public.class_sessions c on c.id = a.session_id
                     where a.user_id = v_uid and c.project_id = s.project_id)
  );
end;
$$;

revoke all on function public.admin_upsert_student(text, text, text, text, text, text, date, text, text, text) from public, anon;
grant execute on function public.admin_upsert_student(text, text, text, text, text, text, date, text, text, text) to authenticated;
revoke all on function public.check_in_by_phone(uuid, text, text) from public;
grant execute on function public.check_in_by_phone(uuid, text, text) to anon, authenticated;
