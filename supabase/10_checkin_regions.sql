-- =========================================================
-- 多地同時開課：同一堂課只能報到一次（接在 01～09 之後執行一次）
--
-- 台北、台中、高雄同一天開同一門課時，三地是三個不同的場次。
-- 這裡規定：同一位學員、同一天、同一個專案、課程名稱相同的場次，只能在其中一個地區報到。
-- 不論是學員掃碼報到或工作人員手動補登，都會檢查。
-- （上午「(上)」和下午「(下)」名稱不同，算兩堂，不受影響）
-- =========================================================

create or replace function public._attendance_one_region()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  s record;
begin
  select project_id, session_date, title into s from public.class_sessions where id = new.session_id;
  if exists (
    select 1
    from public.attendance a
    join public.class_sessions c on c.id = a.session_id
    where a.user_id = new.user_id
      and a.session_id <> new.session_id
      and c.project_id = s.project_id
      and c.session_date = s.session_date
      and c.title = s.title
  ) then
    raise exception 'ALREADY_OTHER_REGION';
  end if;
  return new;
end;
$$;

drop trigger if exists attendance_one_region on public.attendance;
create trigger attendance_one_region before insert on public.attendance
  for each row execute function public._attendance_one_region();
