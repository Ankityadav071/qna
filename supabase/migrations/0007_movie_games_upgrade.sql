-- Upgrade movie voting games: up to 12 movies per poll, custom poster uploads,
-- game categories, optional subtitle/description, and live question editing (no movie changes).

-- 1) Expand movie_games metadata (title up to 120 chars, category, description, visibility toggle)
alter table public.movie_games drop constraint if exists movie_games_title_len;
alter table public.movie_games
  add constraint movie_games_title_len check (char_length(btrim(title)) between 1 and 120);

alter table public.movie_games
  add column if not exists category text not null default 'movie_night',
  add column if not exists description text null,
  add column if not exists show_results_before_vote boolean not null default false;

alter table public.movie_games drop constraint if exists movie_games_category_check;
alter table public.movie_games
  add constraint movie_games_category_check check (
    category in ('movie_night', 'battle', 'overrated', 'rewatch', 'ranking', 'hot_take', 'custom')
  );

alter table public.movie_games drop constraint if exists movie_games_description_len;
alter table public.movie_games
  add constraint movie_games_description_len check (
    description is null or char_length(btrim(description)) <= 120
  );

grant select (category, description, show_results_before_vote) on public.movie_games to authenticated;
grant insert (category, description, show_results_before_vote) on public.movie_games to authenticated;
grant update (category, description, show_results_before_vote) on public.movie_games to authenticated;

-- 2) Allow up to 12 options per game (positions 0..11) + custom uploaded poster URL
alter table public.movie_game_options drop constraint if exists movie_game_options_pos_check;
alter table public.movie_game_options
  add constraint movie_game_options_pos_check check (position between 0 and 11);

alter table public.movie_game_options
  add column if not exists custom_poster_url text null;

alter table public.movie_game_options drop constraint if exists movie_game_options_custom_poster_check;
alter table public.movie_game_options
  add constraint movie_game_options_custom_poster_check check (
    custom_poster_url is null
    or (
      char_length(custom_poster_url) <= 500
      and custom_poster_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/movie-posters/'
    )
  );

grant select (custom_poster_url) on public.movie_game_options to authenticated;
grant insert (custom_poster_url) on public.movie_game_options to authenticated;

-- 3) Create movie-posters storage bucket (public read, owner-scoped write, 512 KB, PNG/JPG/WebP)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('movie-posters', 'movie-posters', true, 524288, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "Movie posters are publicly readable" on storage.objects;
create policy "Movie posters are publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'movie-posters');

drop policy if exists "Users can upload own movie poster" on storage.objects;
create policy "Users can upload own movie poster"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'movie-posters'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can update own movie poster" on storage.objects;
create policy "Users can update own movie poster"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'movie-posters'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'movie-posters'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete own movie poster" on storage.objects;
create policy "Users can delete own movie poster"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'movie-posters'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 4) Update public read & vote RPCs to return new fields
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

  select
    g.id,
    g.slug,
    g.title,
    g.status,
    g.category,
    g.description,
    g.show_results_before_vote,
    u.username,
    u.prompt_icon,
    u.prompt_image_url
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
        'custom_poster_url', o.custom_poster_url,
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
        'custom_poster_url', o.custom_poster_url,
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
