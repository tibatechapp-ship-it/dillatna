-- Restrict profile writes to user-editable columns only.
-- Profile creation remains owned by the Auth trigger (handle_new_user).
begin;
revoke all privileges on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, my_place_key) on table public.profiles to authenticated;
commit;
