# Step 5: owner-only account deletion RPC that revokes sessions and removes auth.users
# (cascading cleanly to public.users, public.messages, public.reports, and public.blocks).
create or replace function public.delete_my_account(p_confirm_username text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_username text;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized');
  end if;

  select u.username into v_username
  from public.users u
  where u.id = v_uid;

  if v_username is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  if lower(btrim(coalesce(p_confirm_username, ''))) <> v_username then
    return jsonb_build_object('ok', false, 'code', 'username_mismatch');
  end if;

  delete from auth.sessions where user_id = v_uid;
  delete from auth.users where id = v_uid;

  return jsonb_build_object('ok', true, 'code', 'deleted');
end;
$$;

revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
