# Movie Voting Games powered by TMDB (optional posters) + salted-hash one-vote-per-voter enforcement.
create table if not exists public.movie_games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  slug text not null unique,
  title text not null,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  constraint movie_games_slug_format check (slug ~ '^[a-z0-9]{6,12}$'),
  constraint movie_games_title_len check (char_length(btrim(title)) between 1 and 80),
  constraint movie_games_status_check check (status in ('active', 'closed'))
);

create index if not exists movie_games_user_created_idx
  on public.movie_games (user_id, created_at desc);

create table if not exists public.movie_game_options (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.movie_games (id) on delete cascade,
  tmdb_id int null,
  title text not null,
  year text null,
  poster_path text null,
  position int not null default 0,
  vote_count int not null default 0,
  constraint movie_game_options_title_len check (char_length(btrim(title)) between 1 and 100),
  constraint movie_game_options_year_fmt check (year is null or year ~ '^[0-9]{4}$'),
  constraint movie_game_options_poster_fmt check (
    poster_path is null or poster_path ~ '^/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$'
  ),
  constraint movie_game_options_pos_check check (position between 0 and 3),
  constraint movie_game_options_vote_nonneg check (vote_count >= 0)
);

create index if not exists movie_game_options_game_pos_idx
  on public.movie_game_options (game_id, position asc);

create table if not exists public.movie_game_votes (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.movie_games (id) on delete cascade,
  option_id uuid not null references public.movie_game_options (id) on delete cascade,
  voter_hash text not null,
  created_at timestamptz not null default now(),
  constraint movie_game_votes_hash_hex check (voter_hash ~ '^[a-f0-9]{64}$'),
  constraint movie_game_votes_unique_voter unique (game_id, voter_hash)
);

create index if not exists movie_game_votes_option_idx
  on public.movie_game_votes (option_id);

alter table public.movie_games enable row level security;
alter table public.movie_game_options enable row level security;
alter table public.movie_game_votes enable row level security;

revoke all on public.movie_games from anon, authenticated;
grant select (id, user_id, slug, title, status, created_at) on public.movie_games to authenticated;
grant insert (user_id, slug, title, status) on public.movie_games to authenticated;
grant update (title, status) on public.movie_games to authenticated;
grant delete on public.movie_games to authenticated;

drop policy if exists "Owners manage own movie games" on public.movie_games;
create policy "Owners manage own movie games"
  on public.movie_games for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.movie_game_options from anon, authenticated;
grant select (id, game_id, tmdb_id, title, year, poster_path, position, vote_count) on public.movie_game_options to authenticated;
grant insert (game_id, tmdb_id, title, year, poster_path, position) on public.movie_game_options to authenticated;
grant delete on public.movie_game_options to authenticated;

drop policy if exists "Owners view own movie options" on public.movie_game_options;
create policy "Owners view own movie options"
  on public.movie_game_options for select
  to authenticated
  using (exists (select 1 from public.movie_games g where g.id = game_id and g.user_id = (select auth.uid())));

drop policy if exists "Owners insert own movie options" on public.movie_game_options;
create policy "Owners insert own movie options"
  on public.movie_game_options for insert
  to authenticated
  with check (exists (select 1 from public.movie_games g where g.id = game_id and g.user_id = (select auth.uid())));

drop policy if exists "Owners delete own movie options" on public.movie_game_options;
create policy "Owners delete own movie options"
  on public.movie_game_options for delete
  to authenticated
  using (exists (select 1 from public.movie_games g where g.id = game_id and g.user_id = (select auth.uid())));

revoke all on public.movie_game_votes from public, anon, authenticated;

create or replace function public.get_public_movie_game(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text;
  v_game record;
  v_options jsonb;
  v_total int;
begin
  v_clean := lower(btrim(coalesce(p_slug, '')));
  if v_clean !~ '^[a-z0-9]{6,12}$' then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  select g.id, g.slug, g.title, g.status, u.username, u.prompt_icon, u.prompt_image_url
  into v_game
  from public.movie_games g
  join public.users u on u.id = g.user_id
  where g.slug = v_clean
  limit 1;

  if v_game.id is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  select
    coalesce(jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'title', o.title,
        'year', o.year,
        'poster_path', o.poster_path,
        'vote_count', o.vote_count
      ) order by o.position asc
    ), '[]'::jsonb),
    coalesce(sum(o.vote_count), 0)
  into v_options, v_total
  from public.movie_game_options o
  where o.game_id = v_game.id;

  return jsonb_build_object(
    'ok', true,
    'game', jsonb_build_object(
      'slug', v_game.slug,
      'title', v_game.title,
      'status', v_game.status,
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
  v_game_id uuid;
  v_status text;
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
  select id, status into v_game_id, v_status
  from public.movie_games
  where slug = v_clean;

  if v_game_id is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  if v_status <> 'active' then
    return jsonb_build_object('ok', false, 'code', 'closed');
  end if;

  select exists (
    select 1 from public.movie_game_options
    where id = p_option_id and game_id = v_game_id
  ) into v_option_valid;

  if not v_option_valid then
    return jsonb_build_object('ok', false, 'code', 'invalid_option');
  end if;

  insert into public.movie_game_votes (game_id, option_id, voter_hash)
  values (v_game_id, p_option_id, p_voter_hash)
  on conflict (game_id, voter_hash) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    update public.movie_game_options
    set vote_count = vote_count + 1
    where id = p_option_id and game_id = v_game_id;
  end if;

  select
    coalesce(jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'title', o.title,
        'year', o.year,
        'poster_path', o.poster_path,
        'vote_count', o.vote_count
      ) order by o.position asc
    ), '[]'::jsonb),
    coalesce(sum(o.vote_count), 0)
  into v_options, v_total
  from public.movie_game_options o
  where o.game_id = v_game_id;

  return jsonb_build_object(
    'ok', true,
    'code', case when v_inserted > 0 then 'voted' else 'already_voted' end,
    'total_votes', v_total,
    'options', v_options
  );
end;
$$;

revoke all on function public.cast_movie_vote(text, uuid, text, text) from public;
grant execute on function public.cast_movie_vote(text, uuid, text, text) to anon, authenticated;
