-- Multiple live questions per creator + question snapshot on messages (zero data loss)
-- + get_public_hub RPC for unified live link-in-bio page (questions + polls/battles + tier lists).

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  slug text not null unique,
  text text not null,
  prompt_icon text not null default 'spark',
  prompt_image_url text null,
  is_active boolean not null default true,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  constraint questions_slug_format check (slug ~ '^[a-z0-9]{6,12}$'),
  constraint questions_text_len check (char_length(btrim(text)) between 1 and 140),
  constraint questions_icon_check check (
    prompt_icon in ('spark', 'heart', 'music', 'coffee', 'moon', 'bolt', 'smile', 'star')
  ),
  constraint questions_image_url_check check (
    prompt_image_url is null
    or (
      char_length(prompt_image_url) <= 500
      and prompt_image_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/prompt-icons/'
    )
  )
);

create index if not exists questions_user_created_idx
  on public.questions (user_id, is_primary desc, created_at desc);

alter table public.questions enable row level security;
revoke all on public.questions from anon, authenticated;
grant select (id, user_id, slug, text, prompt_icon, prompt_image_url, is_active, is_primary, created_at)
  on public.questions to authenticated;
grant insert (user_id, slug, text, prompt_icon, prompt_image_url, is_active, is_primary)
  on public.questions to authenticated;
grant update (text, prompt_icon, prompt_image_url, is_active, is_primary)
  on public.questions to authenticated;
grant delete on public.questions to authenticated;

drop policy if exists "Owners manage own questions" on public.questions;
create policy "Owners manage own questions"
  on public.questions for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Backfill each existing user's primary question safely (idempotent)
insert into public.questions (user_id, slug, text, prompt_icon, prompt_image_url, is_active, is_primary)
select
  u.id,
  lower(substr(md5(u.id::text || '-primary'), 1, 8)),
  u.prompt,
  u.prompt_icon,
  u.prompt_image_url,
  not u.paused,
  true
from public.users u
where not exists (
  select 1 from public.questions q where q.user_id = u.id and q.is_primary = true
);

-- Link messages to question snapshot so deleting/editing a question never loses inbox context
alter table public.messages
  add column if not exists question_id uuid null references public.questions (id) on delete set null,
  add column if not exists question_text text null;

grant select (question_id, question_text) on public.messages to authenticated;

-- Backfill question_text for older messages from the owner's primary question
update public.messages m
set question_text = u.prompt
from public.users u
where m.user_id = u.id and m.question_text is null;

-- Update submit_anonymous_message (backward-compatible defaults for optional question params)
drop function if exists public.submit_anonymous_message(text, text, text, text);
create or replace function public.submit_anonymous_message(
  p_username text,
  p_text text,
  p_sender_hash text,
  p_server_secret text,
  p_question_id uuid default null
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
  v_primary_prompt text;
  v_clean_user text;
  v_clean_text text;
  v_recent_global int;
  v_recent_recipient int;
  v_is_blocked boolean;
  v_qid uuid;
  v_qtext text;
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

  select u.id, u.paused, u.prompt
  into v_user_id, v_paused, v_primary_prompt
  from public.users u
  where u.username = v_clean_user;

  if v_user_id is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  if v_paused then
    return jsonb_build_object('ok', false, 'code', 'paused');
  end if;

  -- Resolve target question belonging to this user
  if p_question_id is not null then
    select q.id, q.text into v_qid, v_qtext
    from public.questions q
    where q.id = p_question_id and q.user_id = v_user_id and q.is_active = true
    limit 1;
  end if;

  if v_qid is null then
    select q.id, q.text into v_qid, v_qtext
    from public.questions q
    where q.user_id = v_user_id and q.is_primary = true
    limit 1;
  end if;

  if v_qtext is null then
    v_qtext := v_primary_prompt;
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

  insert into public.messages (user_id, text, sender_hash, question_id, question_text)
  values (v_user_id, v_clean_text, p_sender_hash, v_qid, v_qtext);

  return jsonb_build_object('ok', true, 'code', 'created');
end;
$$;

revoke all on function public.submit_anonymous_message(text, text, text, text, uuid) from public;
grant execute on function public.submit_anonymous_message(text, text, text, text, uuid) to anon, authenticated;

-- Unified public hub RPC for /[username]: shows all live questions, polls/battles, and public tier lists
create or replace function public.get_public_hub(p_username text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text;
  v_user record;
  v_questions jsonb;
  v_games jsonb;
  v_tiers jsonb;
begin
  v_clean := lower(btrim(coalesce(p_username, '')));
  if char_length(v_clean) < 3
     or char_length(v_clean) > 24
     or v_clean !~ '^[a-z0-9_]+(\.[a-z0-9_]+)*$'
     or v_clean ~ '\.(png|jpg|jpeg|gif|webp|svg|ico)$' then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  select id, username, prompt, paused, prompt_icon, prompt_image_url
  into v_user
  from public.users
  where username = v_clean
  limit 1;

  if v_user.id is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', q.id,
      'slug', q.slug,
      'text', q.text,
      'prompt_icon', q.prompt_icon,
      'prompt_image_url', q.prompt_image_url,
      'is_primary', q.is_primary
    ) order by q.is_primary desc, q.created_at desc
  ), '[]'::jsonb)
  into v_questions
  from public.questions q
  where q.user_id = v_user.id and q.is_active = true;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'slug', g.slug,
      'title', g.title,
      'mode', g.mode,
      'category', g.category,
      'current_round', g.current_round,
      'closes_at', g.closes_at
    ) order by g.created_at desc
  ), '[]'::jsonb)
  into v_games
  from public.movie_games g
  where g.user_id = v_user.id and g.status = 'active';

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'slug', t.slug,
      'title', t.title,
      'subtitle', t.subtitle,
      'theme', t.theme
    ) order by t.updated_at desc
  ), '[]'::jsonb)
  into v_tiers
  from public.tier_lists t
  where t.user_id = v_user.id and t.is_public = true;

  return jsonb_build_object(
    'ok', true,
    'profile', jsonb_build_object(
      'username', v_user.username,
      'prompt', v_user.prompt,
      'paused', v_user.paused,
      'prompt_icon', v_user.prompt_icon,
      'prompt_image_url', v_user.prompt_image_url
    ),
    'questions', v_questions,
    'games', v_games,
    'tier_lists', v_tiers
  );
end;
$$;

revoke all on function public.get_public_hub(text) from public;
grant execute on function public.get_public_hub(text) to anon, authenticated;
