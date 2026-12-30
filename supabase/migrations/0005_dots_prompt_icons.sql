# Upgrade usernames to allow dots (no leading/trailing/double dots or image extensions),
# add prompt_icon + prompt_image_url to public.users, and create prompt-icons storage bucket.
alter table public.users drop constraint if exists users_username_format;
alter table public.users
  add constraint users_username_format check (
    char_length(username) between 3 and 24
    and username ~ '^[a-z0-9_]+(\.[a-z0-9_]+)*$'
    and username !~ '\.(png|jpg|jpeg|gif|webp|svg|ico)$'
  );

alter table public.users
  add column if not exists prompt_icon text not null default 'spark',
  add column if not exists prompt_image_url text null;

alter table public.users drop constraint if exists users_prompt_icon_check;
alter table public.users
  add constraint users_prompt_icon_check check (
    prompt_icon in ('spark', 'heart', 'music', 'coffee', 'moon', 'bolt', 'smile', 'star')
  );

alter table public.users drop constraint if exists users_prompt_image_url_check;
alter table public.users
  add constraint users_prompt_image_url_check check (
    prompt_image_url is null
    or (
      char_length(prompt_image_url) <= 500
      and prompt_image_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/prompt-icons/'
    )
  );

grant select (prompt_icon, prompt_image_url) on public.users to authenticated;
grant insert (prompt, prompt_icon) on public.users to authenticated;
grant update (prompt_icon, prompt_image_url) on public.users to authenticated;

create or replace function app_private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text;
  v_age_confirmed text;
  v_prompt text;
  v_prompt_icon text;
begin
  v_username := lower(btrim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  v_age_confirmed := coalesce(new.raw_user_meta_data ->> 'age_confirmed', 'false');
  v_prompt := btrim(coalesce(new.raw_user_meta_data ->> 'prompt', ''));
  v_prompt_icon := lower(btrim(coalesce(new.raw_user_meta_data ->> 'prompt_icon', 'spark')));

  if v_age_confirmed <> 'true' then
    raise exception 'You must confirm you are 18 or older to create an account.';
  end if;

  if char_length(v_username) < 3
     or char_length(v_username) > 24
     or v_username !~ '^[a-z0-9_]+(\.[a-z0-9_]+)*$'
     or v_username ~ '\.(png|jpg|jpeg|gif|webp|svg|ico)$' then
    raise exception 'Use 3 to 24 lowercase letters, numbers, underscores, or dots (no leading, trailing, or double dots).';
  end if;

  if char_length(v_prompt) < 1 or char_length(v_prompt) > 140 then
    v_prompt := 'Send me something honest, funny, or random.';
  end if;

  if v_prompt_icon not in ('spark', 'heart', 'music', 'coffee', 'moon', 'bolt', 'smile', 'star') then
    v_prompt_icon := 'spark';
  end if;

  insert into public.users (id, username, prompt, prompt_icon, age_confirmed_at)
  values (new.id, v_username, v_prompt, v_prompt_icon, now());

  return new;
end;
$$;

revoke all on function app_private.handle_new_user() from public, anon, authenticated;

create or replace function public.is_username_available(candidate text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text;
begin
  v_clean := lower(btrim(coalesce(candidate, '')));

  if char_length(v_clean) < 3
     or char_length(v_clean) > 24
     or v_clean !~ '^[a-z0-9_]+(\.[a-z0-9_]+)*$'
     or v_clean ~ '\.(png|jpg|jpeg|gif|webp|svg|ico)$' then
    return false;
  end if;

  if v_clean in (
    'signup', 'login', 'signin', 'inbox', 'my-link', 'mylink',
    'settings', 'design', 'privacy', 'terms', 'contact', 'api',
    'auth', 'reset-password', 'forgot-password', 'admin', 'support',
    'help', 'about', 'www'
  ) then
    return false;
  end if;

  return not exists (
    select 1 from public.users where username = v_clean
  );
end;
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

drop function if exists public.get_public_profile(text);
create function public.get_public_profile(p_username text)
returns table (
  username text,
  prompt text,
  paused boolean,
  prompt_icon text,
  prompt_image_url text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text;
begin
  v_clean := lower(btrim(coalesce(p_username, '')));
  if char_length(v_clean) < 3
     or char_length(v_clean) > 24
     or v_clean !~ '^[a-z0-9_]+(\.[a-z0-9_]+)*$'
     or v_clean ~ '\.(png|jpg|jpeg|gif|webp|svg|ico)$' then
    return;
  end if;

  return query
    select u.username, u.prompt, u.paused, u.prompt_icon, u.prompt_image_url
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

  if char_length(v_clean_user) < 3
     or char_length(v_clean_user) > 24
     or v_clean_user !~ '^[a-z0-9_]+(\.[a-z0-9_]+)*$'
     or v_clean_user ~ '\.(png|jpg|jpeg|gif|webp|svg|ico)$' then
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

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prompt-icons', 'prompt-icons', true, 524288, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "Prompt icons are publicly readable" on storage.objects;
create policy "Prompt icons are publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'prompt-icons');

drop policy if exists "Users can upload own prompt icon" on storage.objects;
create policy "Users can upload own prompt icon"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'prompt-icons'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can update own prompt icon" on storage.objects;
create policy "Users can update own prompt icon"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'prompt-icons'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'prompt-icons'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete own prompt icon" on storage.objects;
create policy "Users can delete own prompt icon"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'prompt-icons'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
