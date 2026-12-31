-- 0014_enable_realtime_messages.sql
-- Enable Supabase Realtime postgres_changes on public.messages so owners see
-- live "new reply" indicators in Inbox. Access stays strictly owner-scoped via
-- existing RLS policy: ((SELECT auth.uid()) = user_id).

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
