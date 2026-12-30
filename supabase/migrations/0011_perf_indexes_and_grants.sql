-- Add covering indexes for foreign keys flagged by Supabase Performance Advisor
-- and revoke unnecessary anon execute privilege on authenticated-only advance_movie_game RPC.
create index if not exists messages_question_id_idx
  on public.messages (question_id);

create index if not exists movie_games_winner_option_id_idx
  on public.movie_games (winner_option_id);

revoke execute on function public.advance_movie_game(uuid) from anon;
