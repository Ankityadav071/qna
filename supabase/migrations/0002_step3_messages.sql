# Step 3: messages table, strict RLS (no client INSERT, no sender_hash SELECT),
# server-secret-gated submit RPC, and safe public profile lookup RPC.
create extension if not exists pgcrypto with schema extensions;

create table if not exists app_private.runtime_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table app_private.runtime_config enable row level security;
revoke all on app_private.runtime_config from public, anon, authenticated;

insert into app_private.runtime_config (key, value)
values ('message_api_secret', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (key) do nothing;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  text text not null,
  read boolean not null default false,
  hidden boolean not null default false,
  sender_hash text not null,
  created_at timestamptz not null default now(),
  constraint messages_text_length check (char_length(btrim(text)) between 1 and 300),
  constraint messages_sender_hash_hex check (sender_hash ~ '^[a-f0-9]{64}$')
);

create index if not exists messages_user_created_idx
  on public.messages (user_id, created_at desc);

create index if not exists messages_sender_created_idx
  on public.messages (sender_hash, created_at desc);

create index if not exists messages_sender_user_created_idx
  on public.messages (sender_hash, user_id, created_at desc);

alter table public.messages enable row level security;

revoke all on public.messages from anon;
revoke all on public.messages from authenticated;

grant select (id, user_id, text, read, hidden, created_at) on public.messages to authenticated;
grant update (read, hidden) on public.messages to authenticated;
grant delete on public.messages to authenticated;

drop policy if exists "Owners can read own messages" on public.messages;
create policy "Owners can read own messages"
  on public.messages for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Owners can update own messages" on public.messages;
create policy "Owners can update own messages"
  on public.messages for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners can delete own messages" on public.messages;
create policy "Owners can delete own messages"
  on public.messages for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.get_public_profile(p_username text)
returns table (
  username text,
  prompt text,
  paused boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text;
begin
  v_clean := lower(btrim(coalesce(p_username, '')));
  if v_clean !~ '^[a-z0-9_]{3,20}$' then
    return;
  end if;

  return query
    select u.username, u.prompt, u.paused
    from public.users u
    where u.username = v_clean
    limit 1;
end;
$$;

revoke all on function public.get_public_profile(text) from public;
grant execute on function public.get_public_profile(text) to anon, authenticated;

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
