-- =========================================================
-- 後台修改學員資料（接在 01～10 之後執行一次）
-- admin.html →「學員管理」→ 點學員 →「編輯資料」
--
-- * 可改：姓名、手機（＝登入帳號）、Email、學校、科系、生日、地址
-- * 欄位清空＝刪除該欄資料
-- * 改手機時，登入帳號一起換成新手機；新手機不能和別人重複
-- * 可順便重設密碼（填新的身分證字號或任意 6 碼以上密碼）
-- * 助教不能修改管理員或其他助教的手機和密碼（避免盜用後台帳號）
-- =========================================================

create or replace function public.admin_update_student(
  p_user            uuid,
  p_phone           text,
  p_full_name       text,
  p_email           text default null,
  p_school          text default null,
  p_department      text default null,
  p_birthday        date default null,
  p_address         text default null,
  p_reset_password  text default null      -- 留空＝不改密碼
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  v_phone text := public._norm_phone(p_phone);
  v_pw    text := trim(coalesce(p_reset_password, ''));
  v_old   record;
  v_login text;
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p_full_name), '') = '' then raise exception 'NAME_REQUIRED'; end if;
  if v_phone !~ '^09\d{8}$' then raise exception 'BAD_PHONE: %', p_phone; end if;
  if v_pw ~* '^[a-z][0-9a-d]\d{8}$' then v_pw := upper(v_pw); end if;
  if v_pw <> '' and char_length(v_pw) < 6 then raise exception 'PASSWORD_TOO_SHORT'; end if;

  select id, role, login_phone into v_old from public.profiles where id = p_user;
  if v_old.id is null then raise exception 'STUDENT_NOT_FOUND'; end if;

  -- 助教不能動管理員／助教的登入資料
  if auth.uid() is not null and not public.is_owner() and v_old.role in ('admin', 'staff')
     and (v_phone is distinct from v_old.login_phone or v_pw <> '') then
    raise exception 'FORBIDDEN_STAFF_ACCOUNT';
  end if;

  -- 換手機：檢查重複，並同步更換登入帳號
  if v_phone is distinct from v_old.login_phone then
    if exists (select 1 from public.profiles where login_phone = v_phone and id <> p_user) then
      raise exception 'PHONE_TAKEN';
    end if;
    v_login := v_phone || '@' || public._login_domain();
    if exists (select 1 from auth.users where email = v_login and id <> p_user) then
      raise exception 'PHONE_TAKEN';
    end if;
    update auth.users set email = v_login, updated_at = now() where id = p_user;
    update auth.identities
       set identity_data = identity_data || jsonb_build_object('email', v_login), updated_at = now()
     where user_id = p_user and provider = 'email';
  end if;

  if v_pw <> '' then
    update auth.users set encrypted_password = extensions.crypt(v_pw, extensions.gen_salt('bf')), updated_at = now()
    where id = p_user;
  end if;

  update public.profiles set
    full_name   = trim(p_full_name),
    login_phone = v_phone,
    phone       = v_phone,
    email       = nullif(trim(coalesce(p_email, '')), ''),
    school      = nullif(trim(coalesce(p_school, '')), ''),
    department  = nullif(trim(coalesce(p_department, '')), ''),
    birthday    = p_birthday,
    address     = nullif(trim(coalesce(p_address, '')), '')
  where id = p_user;

  return json_build_object('user_id', p_user, 'phone_changed', v_phone is distinct from v_old.login_phone, 'password_reset', v_pw <> '');
end;
$$;

revoke all on function public.admin_update_student(uuid, text, text, text, text, text, date, text, text) from public, anon;
grant execute on function public.admin_update_student(uuid, text, text, text, text, text, date, text, text) to authenticated;
