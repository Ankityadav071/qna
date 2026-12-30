-- Upgrade: Elimination Battle Mode, timed auto-close/auto-advance rounds,
-- winner tracking for both polls and battles, and Movies of the Year Tier Lists with live sync.

-- 1) Extend movie_games for Battle Mode, timers, round history, and winner
alter table public.movie_games
  add column if not exists mode text not null default 'poll',
  add column if not exists current_round int not null default 1,
  add column if not exists closes_at timestamptz null,
  add column if not exists round_duration_minutes int null,
  add column if not exists round_history jsonb not null default '[]'::jsonb,
  add column if not exists winner_option_id uuid null references public.movie_game_options (id) on delete set null;

alter table public.movie_games drop constraint if exists movie_games_mode_check;
alter table public.movie_games
  add constraint movie_games_mode_check check (mode in ('poll', 'battle'));

alter table public.movie_games drop constraint if exists movie_games_round_check;
alter table public.movie_games
  add constraint movie_games_round_check check (current_round >= 1 and current_round <= 20);

alter table public.movie_games drop constraint if exists movie_games_round_duration_check;
alter table public.movie_games
  add constraint movie_games_round_duration_check check (
    round_duration_minutes is null or (round_duration_minutes >= 5 and round_duration_minutes <= 10080)
  );

grant select (mode, current_round, closes_at, round_duration_minutes, round_history, winner_option_id)
  on public.movie_games to authenticated;
grant insert (mode, current_round, closes_at, round_duration_minutes)
  on public.movie_games to authenticated;
grant update (closes_at, round_duration_minutes)
  on public.movie_games to authenticated;

-- 2) Track eliminated round on options + per-round votes
alter table public.movie_game_options
  add column if not exists eliminated_in_round int null;

grant select (eliminated_in_round) on public.movie_game_options to authenticated;

alter table public.movie_game_votes
  add column if not exists round int not null default 1;

alter table public.movie_game_votes drop constraint if exists movie_game_votes_unique_voter;
alter table public.movie_game_votes
  add constraint movie_game_votes_unique_voter_round unique (game_id, round, voter_hash);

-- 3) Internal helper: safely close a poll or advance a battle round (row-locked)
create or replace function app_private.close_or_advance_game(
  p_game_id uuid,
  p_only_if_expired boolean default false
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game record;
  v_active_count int;
  v_winner_id uuid;
  v_elim record;
  v_survivor record;
  v_total_round_votes int;
  v_next_closes_at timestamptz;
  v_new_entry jsonb;
begin
  select * into v_game
  from public.movie_games
  where id = p_game_id
  for update;

  if v_game.id is null or v_game.status <> 'active' then
    return false;
  end if;

  if p_only_if_expired then
    if v_game.closes_at is null or v_game.closes_at > now() then
      return false;
    end if;
  end if;

  if v_game.mode = 'poll' then
    select o.id into v_winner_id
    from public.movie_game_options o
    where o.game_id = v_game.id
    order by o.vote_count desc, o.position asc
    limit 1;

    update public.movie_games
    set status = 'closed',
        winner_option_id = v_winner_id,
        closes_at = null
    where id = v_game.id;
    return true;
  end if;

  -- Battle mode: count remaining active movies
  select count(*) into v_active_count
  from public.movie_game_options
  where game_id = v_game.id and eliminated_in_round is null;

  if v_active_count <= 1 then
    select id into v_winner_id
    from public.movie_game_options
    where game_id = v_game.id and eliminated_in_round is null
    order by position asc
    limit 1;

    update public.movie_games
    set status = 'closed',
        winner_option_id = v_winner_id,
        closes_at = null
    where id = v_game.id;
    return true;
  end if;

  -- Total votes in this round among active movies
  select coalesce(sum(vote_count), 0) into v_total_round_votes
  from public.movie_game_options
  where game_id = v_game.id and eliminated_in_round is null;

  -- Eliminate the active movie with the MOST votes in this round
  select * into v_elim
  from public.movie_game_options
  where game_id = v_game.id and eliminated_in_round is null
  order by vote_count desc, position asc
  limit 1;

  update public.movie_game_options
  set eliminated_in_round = v_game.current_round
  where id = v_elim.id;

  v_new_entry := jsonb_build_object(
    'round', v_game.current_round,
    'eliminated_id', v_elim.id,
    'eliminated_title', v_elim.title,
    'eliminated_year', v_elim.year,
    'eliminated_poster_path', v_elim.poster_path,
    'eliminated_custom_poster_url', v_elim.custom_poster_url,
    'votes', v_elim.vote_count,
    'total_votes', v_total_round_votes,
    'closed_at', now()
  );

  -- Remaining active count after elimination
  v_active_count := v_active_count - 1;

  if v_active_count <= 1 then
    select * into v_survivor
    from public.movie_game_options
    where game_id = v_game.id and eliminated_in_round is null
    order by position asc
    limit 1;

    update public.movie_games
    set status = 'closed',
        winner_option_id = v_survivor.id,
        round_history = coalesce(round_history, '[]'::jsonb) || jsonb_build_array(v_new_entry),
        closes_at = null
    where id = v_game.id;
  else
    -- Reset vote_count for the next round on surviving movies only
    update public.movie_game_options
    set vote_count = 0
    where game_id = v_game.id and eliminated_in_round is null;

    v_next_closes_at := case
      when v_game.round_duration_minutes is not null
        then now() + make_interval(mins => v_game.round_duration_minutes)
      else null
    end;

    update public.movie_games
    set current_round = v_game.current_round + 1,
        round_history = coalesce(round_history, '[]'::jsonb) || jsonb_build_array(v_new_entry),
        closes_at = v_next_closes_at
    where id = v_game.id;
  end if;

  return true;
end;
$$;

revoke all on function app_private.close_or_advance_game(uuid, boolean) from public, anon, authenticated;

-- 4) Owner RPC to manually close a poll or eliminate & advance a battle round
create or replace function public.advance_movie_game(p_game_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_game record;
  v_options jsonb;
begin
  v_uid := auth.uid();
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized');
  end if;

  select id, user_id into v_game
  from public.movie_games
  where id = p_game_id;

  if v_game.id is null or v_game.user_id <> v_uid then
    return jsonb_build_object('ok', false, 'code', 'forbidden');
  end if;

  perform app_private.close_or_advance_game(p_game_id, false);

  select * into v_game from public.movie_games where id = p_game_id;
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'title', o.title,
      'year', o.year,
      'poster_path', o.poster_path,
      'custom_poster_url', o.custom_poster_url,
      'vote_count', o.vote_count,
      'eliminated_in_round', o.eliminated_in_round
    ) order by o.position asc
  ), '[]'::jsonb)
  into v_options
  from public.movie_game_options o
  where o.game_id = p_game_id;

  return jsonb_build_object(
    'ok', true,
    'game', jsonb_build_object(
      'id', v_game.id,
      'status', v_game.status,
      'mode', v_game.mode,
      'current_round', v_game.current_round,
      'closes_at', v_game.closes_at,
      'round_history', v_game.round_history,
      'winner_option_id', v_game.winner_option_id
    ),
    'options', v_options
  );
end;
$$;

revoke all on function public.advance_movie_game(uuid) from public;
grant execute on function public.advance_movie_game(uuid) to authenticated;

-- 5) Update public read & vote RPCs with timer auto-resolution + battle fields
create or replace function public.get_public_movie_game(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text;
  v_game_id uuid;
  v_game record;
  v_options jsonb;
  v_total int;
begin
  v_clean := lower(btrim(coalesce(p_slug, '')));
  if v_clean !~ '^[a-z0-9]{6,12}$' then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  select id into v_game_id from public.movie_games where slug = v_clean limit 1;
  if v_game_id is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  -- Lazily resolve expired timers on read so battles/polls update right on time
  perform app_private.close_or_advance_game(v_game_id, true);

  select
    g.id,
    g.slug,
    g.title,
    g.status,
    g.mode,
    g.current_round,
    g.closes_at,
    g.round_duration_minutes,
    g.round_history,
    g.winner_option_id,
    g.category,
    g.description,
    g.show_results_before_vote,
    u.username,
    u.prompt_icon,
    u.prompt_image_url
  into v_game
  from public.movie_games g
  join public.users u on u.id = g.user_id
  where g.id = v_game_id
  limit 1;

  select
    coalesce(jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'title', o.title,
        'year', o.year,
        'poster_path', o.poster_path,
        'custom_poster_url', o.custom_poster_url,
        'vote_count', o.vote_count,
        'eliminated_in_round', o.eliminated_in_round
      ) order by o.position asc
    ), '[]'::jsonb),
    coalesce(sum(case when o.eliminated_in_round is null then o.vote_count else 0 end), 0)
  into v_options, v_total
  from public.movie_game_options o
  where o.game_id = v_game.id;

  return jsonb_build_object(
    'ok', true,
    'game', jsonb_build_object(
      'slug', v_game.slug,
      'title', v_game.title,
      'status', v_game.status,
      'mode', v_game.mode,
      'current_round', v_game.current_round,
      'closes_at', v_game.closes_at,
      'round_duration_minutes', v_game.round_duration_minutes,
      'round_history', v_game.round_history,
      'winner_option_id', v_game.winner_option_id,
      'category', v_game.category,
      'description', v_game.description,
      'show_results_before_vote', v_game.show_results_before_vote,
      'username', v_game.username,
      'prompt_icon', v_game.prompt_icon,
      'prompt_image_url', v_game.prompt_image_url,
      'total_votes', v_total
    ),
    'options', v_options
  );
end;
$$;

revoke all on function public.get_public_movie_game(text) from public;
grant execute on function public.get_public_movie_game(text) to anon, authenticated;

create or replace function public.cast_movie_vote(
  p_slug text,
  p_option_id uuid,
  p_voter_hash text,
  p_server_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
  v_clean text;
  v_game record;
  v_option_valid boolean;
  v_inserted int;
  v_options jsonb;
  v_total int;
begin
  select value into v_secret
  from app_private.runtime_config
  where key = 'message_api_secret';

  if v_secret is null or p_server_secret is null or p_server_secret <> v_secret then
    return jsonb_build_object('ok', false, 'code', 'unauthorized');
  end if;

  if p_voter_hash is null or p_voter_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'code', 'invalid_voter');
  end if;

  v_clean := lower(btrim(coalesce(p_slug, '')));
  select id into v_game
  from public.movie_games
  where slug = v_clean;

  if v_game.id is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  -- Resolve expired timers before accepting a new vote
  perform app_private.close_or_advance_game(v_game.id, true);

  select id, status, mode, current_round, closes_at, round_history, winner_option_id
  into v_game
  from public.movie_games
  where id = v_game.id;

  if v_game.status <> 'active' then
    return jsonb_build_object('ok', false, 'code', 'closed');
  end if;

  select exists (
    select 1 from public.movie_game_options
    where id = p_option_id
      and game_id = v_game.id
      and eliminated_in_round is null
  ) into v_option_valid;

  if not v_option_valid then
    return jsonb_build_object('ok', false, 'code', 'invalid_option');
  end if;

  insert into public.movie_game_votes (game_id, option_id, voter_hash, round)
  values (v_game.id, p_option_id, p_voter_hash, v_game.current_round)
  on conflict (game_id, round, voter_hash) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    update public.movie_game_options
    set vote_count = vote_count + 1
    where id = p_option_id and game_id = v_game.id;
  end if;

  select
    coalesce(jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'title', o.title,
        'year', o.year,
        'poster_path', o.poster_path,
        'custom_poster_url', o.custom_poster_url,
        'vote_count', o.vote_count,
        'eliminated_in_round', o.eliminated_in_round
      ) order by o.position asc
    ), '[]'::jsonb),
    coalesce(sum(case when o.eliminated_in_round is null then o.vote_count else 0 end), 0)
  into v_options, v_total
  from public.movie_game_options o
  where o.game_id = v_game.id;

  return jsonb_build_object(
    'ok', true,
    'code', case when v_inserted > 0 then 'voted' else 'already_voted' end,
    'current_round', v_game.current_round,
    'status', v_game.status,
    'closes_at', v_game.closes_at,
    'round_history', v_game.round_history,
    'winner_option_id', v_game.winner_option_id,
    'total_votes', v_total,
    'options', v_options
  );
end;
$$;

revoke all on function public.cast_movie_vote(text, uuid, text, text) from public;
grant execute on function public.cast_movie_vote(text, uuid, text, text) to anon, authenticated;

-- 6) Movies of the Year / Custom Tier Lists with live cloud sync
create table if not exists public.tier_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  slug text not null unique,
  title text not null,
  subtitle text null,
  is_public boolean not null default true,
  theme text not null default 'newyear',
  tiers jsonb not null default '[]'::jsonb,
  unranked jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint tier_lists_slug_format check (slug ~ '^[a-z0-9]{6,12}$'),
  constraint tier_lists_title_len check (char_length(btrim(title)) between 1 and 100),
  constraint tier_lists_subtitle_len check (subtitle is null or char_length(btrim(subtitle)) <= 120),
  constraint tier_lists_theme_check check (theme in ('sunset', 'berry', 'citrus', 'midnight', 'ocean', 'newyear')),
  constraint tier_lists_tiers_array check (jsonb_typeof(tiers) = 'array'),
  constraint tier_lists_unranked_array check (jsonb_typeof(unranked) = 'array')
);

create index if not exists tier_lists_user_updated_idx
  on public.tier_lists (user_id, updated_at desc);

alter table public.tier_lists enable row level security;
revoke all on public.tier_lists from anon, authenticated;
grant select (id, user_id, slug, title, subtitle, is_public, theme, tiers, unranked, updated_at, created_at)
  on public.tier_lists to authenticated;
grant insert (user_id, slug, title, subtitle, is_public, theme, tiers, unranked)
  on public.tier_lists to authenticated;
grant update (title, subtitle, is_public, theme, tiers, unranked, updated_at)
  on public.tier_lists to authenticated;
grant delete on public.tier_lists to authenticated;

drop policy if exists "Owners manage own tier lists" on public.tier_lists;
create policy "Owners manage own tier lists"
  on public.tier_lists for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.get_public_tier_list(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text;
  v_list record;
begin
  v_clean := lower(btrim(coalesce(p_slug, '')));
  if v_clean !~ '^[a-z0-9]{6,12}$' then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  select
    t.slug,
    t.title,
    t.subtitle,
    t.theme,
    t.tiers,
    t.unranked,
    t.updated_at,
    u.username,
    u.prompt_icon,
    u.prompt_image_url
  into v_list
  from public.tier_lists t
  join public.users u on u.id = t.user_id
  where t.slug = v_clean and t.is_public = true
  limit 1;

  if v_list.slug is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  return jsonb_build_object(
    'ok', true,
    'tier_list', jsonb_build_object(
      'slug', v_list.slug,
      'title', v_list.title,
      'subtitle', v_list.subtitle,
      'theme', v_list.theme,
      'tiers', v_list.tiers,
      'unranked', v_list.unranked,
      'updated_at', v_list.updated_at,
      'username', v_list.username,
      'prompt_icon', v_list.prompt_icon,
      'prompt_image_url', v_list.prompt_image_url
    )
  );
end;
$$;

revoke all on function public.get_public_tier_list(text) from public;
grant execute on function public.get_public_tier_list(text) to anon, authenticated;
