-- =========================================================
-- 手機 QR Code 報到（接在 01、02 之後執行）
--
-- 流程：
--   1. 行政在 admin.html 選場次 → 按「開放報到」
--   2. 投影幕顯示 QR Code（每 20 秒自動換一次）
--   3. 學員用手機掃描 → 登入 → 自動登記「現場」出席
--
-- 防代簽設計：
--   - QR Code 裡的驗證碼每 20 秒更換，2 分鐘後失效，拍照傳給沒到場的人也很快就不能用
--   - 只有開放報到的時段內能報到（預設 3 小時，可手動關閉）
--   - 只有加入該專案的學員能報到
--   - 每堂課每人只會記一次
-- =========================================================

create extension if not exists pgcrypto with schema extensions;

-- 場次新增：上課時間、報到密鑰、開放報到截止時間
alter table public.class_sessions
  add column if not exists start_time         time,
  add column if not exists checkin_secret     text not null default encode(extensions.gen_random_bytes(16), 'hex'),
  add column if not exists checkin_open_until timestamptz;

-- 學員看得到場次，但「看不到」報到密鑰
revoke select on public.class_sessions from authenticated;
grant  select (id, project_id, session_date, start_time, title, lecturer, region, session_type, checkin_open_until)
  on public.class_sessions to authenticated;
grant insert, update, delete on public.class_sessions to authenticated;  -- 仍受 RLS 限制，只有管理員能寫

-- ---------- 內部：算出某個時段的驗證碼 ----------
create or replace function public._checkin_token(p_secret text, p_slot bigint)
returns text language sql immutable set search_path = public, extensions as $$
  select substr(encode(extensions.hmac(p_slot::text, p_secret, 'sha256'), 'hex'), 1, 10);
$$;
revoke all on function public._checkin_token(text, bigint) from public, anon, authenticated;

create or replace function public._checkin_slot()
returns bigint language sql stable as $$
  select floor(extract(epoch from now()) / 20)::bigint;
$$;

-- ---------- 管理員：開放／關閉報到 ----------
create or replace function public.admin_open_checkin(p_session uuid, p_minutes int default 180)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_until timestamptz;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.class_sessions
     set checkin_open_until = now() + make_interval(mins => greatest(5, least(p_minutes, 720)))
   where id = p_session
  returning checkin_open_until into v_until;
  if v_until is null then raise exception 'SESSION_NOT_FOUND'; end if;
  return v_until;
end;
$$;

create or replace function public.admin_close_checkin(p_session uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.class_sessions set checkin_open_until = null where id = p_session;
end;
$$;

-- ---------- 管理員：取得目前的 QR 驗證碼（前端每幾秒呼叫一次）----------
create or replace function public.admin_checkin_token(p_session uuid)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare s record; v_slot bigint := public._checkin_slot();
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select id, checkin_secret, checkin_open_until into s from public.class_sessions where id = p_session;
  if s.id is null then raise exception 'SESSION_NOT_FOUND'; end if;
  return json_build_object(
    'token',       public._checkin_token(s.checkin_secret, v_slot),
    'refresh_at',  to_timestamp((v_slot + 1) * 20),
    'open_until',  s.checkin_open_until,
    'is_open',     coalesce(s.checkin_open_until > now(), false),
    'count',       (select count(*) from public.attendance where session_id = p_session)
  );
end;
$$;

-- ---------- 學員：掃 QR 報到 ----------
create or replace function public.check_in(p_session uuid, p_token text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  s record;
  v_uid uuid := auth.uid();
  v_slot bigint := public._checkin_slot();
  v_ok boolean := false;
  v_rows int;
  i int;
begin
  if v_uid is null then raise exception 'NOT_LOGGED_IN'; end if;

  select id, project_id, title, session_date, checkin_secret, checkin_open_until
    into s from public.class_sessions where id = p_session;
  if s.id is null then raise exception 'SESSION_NOT_FOUND'; end if;
  if s.checkin_open_until is null or s.checkin_open_until < now() then raise exception 'CHECKIN_CLOSED'; end if;

  -- 驗證碼：接受最近 2 分鐘內（6 個時段）出現過的
  for i in 0..5 loop
    if p_token = public._checkin_token(s.checkin_secret, v_slot - i) then v_ok := true; exit; end if;
  end loop;
  if not v_ok then raise exception 'TOKEN_EXPIRED'; end if;

  if not exists (select 1 from public.enrollments
                 where user_id = v_uid and project_id = s.project_id and status <> 'paused') then
    raise exception 'NOT_ENROLLED';
  end if;

  insert into public.attendance (session_id, user_id, attended_via)
  values (s.id, v_uid, '現場')
  on conflict (session_id, user_id) do nothing;
  get diagnostics v_rows = row_count;

  return json_build_object(
    'status',       case when v_rows = 1 then 'ok' else 'already' end,
    'project_slug', (select slug from public.projects where id = s.project_id),
    'full_name',    (select full_name from public.profiles where id = v_uid),
    'title',        s.title,
    'session_date', s.session_date,
    'checked_at',   (select checked_at from public.attendance where session_id = s.id and user_id = v_uid),
    'total',        (select count(*) from public.attendance a join public.class_sessions c on c.id = a.session_id
                     where a.user_id = v_uid and c.project_id = s.project_id)
  );
end;
$$;

revoke all on function public.admin_open_checkin(uuid, int), public.admin_close_checkin(uuid),
                       public.admin_checkin_token(uuid), public.check_in(uuid, text) from public, anon;
grant execute on function public.admin_open_checkin(uuid, int), public.admin_close_checkin(uuid),
                          public.admin_checkin_token(uuid), public.check_in(uuid, text) to authenticated;

