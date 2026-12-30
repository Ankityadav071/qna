# Step 2: public.users profile table, RLS policies, atomic signup trigger, and username check RPC
create schema if not exists app_private;

create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  prompt text not null default 'Send me something honest, funny, or random.',
  paused boolean not null default false,
  age_confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint users_username_format check (username ~ '^[a-z0-9_]{3,20}$'),
  constraint users_username_reserved check (
    username not in (
      'signup', 'login', 'signin', 'inbox', 'my-link', 'mylink',
      'settings', 'design', 'privacy', 'terms', 'contact', 'api',
      'auth', 'reset-password', 'forgot-password', 'admin', 'support',
      'help', 'about', 'www'
    )
  ),
  constraint users_prompt_length check (char_length(btrim(prompt)) between 1 and 140)
);

alter table public.users enable row level security;

revoke all on public.users from anon;
revoke all on public.users from authenticated;

grant select (id, username, prompt, paused, age_confirmed_at, created_at) on public.users to authenticated;
grant insert (id, username, prompt, paused, age_confirmed_at) on public.users to authenticated;
grant update (prompt, paused) on public.users to authenticated;

drop policy if exists "Users can view own profile" on public.users;
create policy "Users can view own profile"
  on public.users for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert own profile" on public.users;
create policy "Users can insert own profile"
  on public.users for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.users;
create policy "Users can update own profile"
  on public.users for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function app_private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text;
  v_age_confirmed text;
begin
  v_username := lower(btrim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  v_age_confirmed := coalesce(new.raw_user_meta_data ->> 'age_confirmed', 'false');

  if v_age_confirmed <> 'true' then
    raise exception 'You must confirm you are 18 or older to create an account.';
  end if;

  if v_username !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'Username must be 3 to 20 lowercase letters, numbers, or underscores.';
  end if;

  insert into public.users (id, username, age_confirmed_at)
  values (new.id, v_username, now());

  return new;
end;
$$;

revoke all on function app_private.handle_new_user() from public;
revoke all on function app_private.handle_new_user() from anon;
revoke all on function app_private.handle_new_user() from authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function app_private.handle_new_user();

-- Returns boolean availability only (never exposes emails, IDs, or profile lists).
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

  if v_clean !~ '^[a-z0-9_]{3,20}$' then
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
