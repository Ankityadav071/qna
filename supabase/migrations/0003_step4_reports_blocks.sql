# Step 4: reports, blocks (zero client grants), owner-only block_message_sender RPC,
# and silent block enforcement inside submit_anonymous_message.
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  reporter_id uuid not null references public.users (id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now(),
  constraint reports_reason_check check (
    reason in ('harassment', 'threats', 'hate', 'spam', 'self_harm', 'other')
  ),
  constraint reports_unique_per_message unique (message_id, reporter_id)
);

create index if not exists reports_message_idx on public.reports (message_id);
create index if not exists reports_reporter_idx on public.reports (reporter_id);

alter table public.reports enable row level security;
revoke all on public.reports from anon;
revoke all on public.reports from authenticated;
grant insert (message_id, reporter_id, reason) on public.reports to authenticated;
grant select (id, message_id, reason, created_at) on public.reports to authenticated;

drop policy if exists "Owners can report own messages" on public.reports;
create policy "Owners can report own messages"
  on public.reports for insert
  to authenticated
  with check (
    (select auth.uid()) = reporter_id
    and exists (
      select 1 from public.messages m
      where m.id = message_id
        and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can view own reports" on public.reports;
create policy "Owners can view own reports"
  on public.reports for select
  to authenticated
  using ((select auth.uid()) = reporter_id);

create table if not exists public.blocks (
  user_id uuid not null references public.users (id) on delete cascade,
  sender_hash text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, sender_hash),
  constraint blocks_sender_hash_hex check (sender_hash ~ '^[a-f0-9]{64}$')
);

alter table public.blocks enable row level security;
revoke all on public.blocks from public, anon, authenticated;

create or replace function public.block_message_sender(p_message_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_sender_hash text;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized');
  end if;

  select m.sender_hash into v_sender_hash
  from public.messages m
  where m.id = p_message_id
    and m.user_id = v_uid;

  if v_sender_hash is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  insert into public.blocks (user_id, sender_hash)
  values (v_uid, v_sender_hash)
  on conflict (user_id, sender_hash) do nothing;

  update public.messages
  set hidden = true
  where id = p_message_id
    and user_id = v_uid;

  return jsonb_build_object('ok', true, 'code', 'blocked');
end;
$$;

revoke all on function public.block_message_sender(uuid) from public, anon;
grant execute on function public.block_message_sender(uuid) to authenticated;

create or replace function public.submit_anonymous_message(
  p_username text,
  p_text text,
  p_sender_hash text,
  p_server_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
  v_user_id uuid;
  v_paused boolean;
  v_clean_user text;
  v_clean_text text;
  v_recent_global int;
  v_recent_recipient int;
  v_is_blocked boolean;
begin
  select value into v_secret
  from app_private.runtime_config
  where key = 'message_api_secret';

  if v_secret is null or p_server_secret is null or p_server_secret <> v_secret then
    return jsonb_build_object('ok', false, 'code', 'unauthorized');
  end if;

  v_clean_user := lower(btrim(coalesce(p_username, '')));
  v_clean_text := btrim(coalesce(p_text, ''));

  if v_clean_user !~ '^[a-z0-9_]{3,20}$' then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  if char_length(v_clean_text) < 1 or char_length(v_clean_text) > 300 then
    return jsonb_build_object('ok', false, 'code', 'invalid_text');
  end if;

  if p_sender_hash is null or p_sender_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'code', 'invalid_sender');
  end if;

  if v_clean_text ~* '(https?://|www\.)' then
    return jsonb_build_object('ok', false, 'code', 'blocked_content');
  end if;

  select u.id, u.paused into v_user_id, v_paused
  from public.users u
  where u.username = v_clean_user;

  if v_user_id is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  if v_paused then
    return jsonb_build_object('ok', false, 'code', 'paused');
  end if;

  select exists (
    select 1 from public.blocks b
    where b.user_id = v_user_id
      and b.sender_hash = p_sender_hash
  ) into v_is_blocked;

  if v_is_blocked then
    return jsonb_build_object('ok', true, 'code', 'created');
  end if;

  select count(*) into v_recent_recipient
  from public.messages m
  where m.sender_hash = p_sender_hash
    and m.user_id = v_user_id
    and m.created_at > now() - interval '10 minutes';

  if v_recent_recipient >= 3 then
    return jsonb_build_object('ok', false, 'code', 'rate_limited');
  end if;

  select count(*) into v_recent_global
  from public.messages m
  where m.sender_hash = p_sender_hash
    and m.created_at > now() - interval '10 minutes';

  if v_recent_global >= 6 then
    return jsonb_build_object('ok', false, 'code', 'rate_limited');
  end if;

  insert into public.messages (user_id, text, sender_hash)
  values (v_user_id, v_clean_text, p_sender_hash);

  return jsonb_build_object('ok', true, 'code', 'created');
end;
$$;

revoke all on function public.submit_anonymous_message(text, text, text, text) from public;
grant execute on function public.submit_anonymous_message(text, text, text, text) to anon, authenticated;
