-- 0013_perf_inbox_indexes.sql
-- Partial covering indexes for Inbox messages list and unread badge counts
-- queried on every authenticated creator tab.

create index if not exists messages_user_visible_created_idx
  on public.messages (user_id, created_at desc)
  where hidden = false;

create index if not exists messages_user_unread_idx
  on public.messages (user_id)
  where hidden = false and read = false;
