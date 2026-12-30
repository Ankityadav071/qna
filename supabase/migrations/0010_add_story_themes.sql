-- Expand allowed story/board themes on tier_lists (forward-only, keeps all 6 existing themes).
alter table public.tier_lists drop constraint if exists tier_lists_theme_check;
alter table public.tier_lists
  add constraint tier_lists_theme_check check (
    theme in (
      'sunset',
      'berry',
      'citrus',
      'midnight',
      'ocean',
      'newyear',
      'emerald',
      'aurora',
      'sakura',
      'lava',
      'cyber',
      'graphite'
    )
  );
