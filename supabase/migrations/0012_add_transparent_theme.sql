-- Expand tier_lists_theme_check to include 'transparent' (forward-only, keeps all 12 existing themes).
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
      'graphite',
      'transparent'
    )
  );
