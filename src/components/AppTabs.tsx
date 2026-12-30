import Link from "next/link";

interface AppTabsProps {
  active: "my-link" | "inbox" | "settings";
  unreadCount?: number;
}

export function AppTabs({ active, unreadCount = 0 }: AppTabsProps) {
  return (
    <nav
      aria-label="Account sections"
      className="grid grid-cols-3 gap-1 rounded-full bg-white/95 p-1.5 shadow-[var(--shadow-note)]"
    >
      <Link
        href="/my-link"
        aria-current={active === "my-link" ? "page" : undefined}
        className={`inline-flex min-h-11 items-center justify-center rounded-full px-2 text-[0.875rem] font-extrabold transition-colors ${
          active === "my-link"
            ? "bg-ink-primary text-white shadow-sm"
            : "text-ink-secondary hover:text-ink-primary"
        }`}
      >
        My link
      </Link>
      <Link
        href="/inbox"
        aria-current={active === "inbox" ? "page" : undefined}
        className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-[0.875rem] font-extrabold transition-colors ${
          active === "inbox"
            ? "bg-ink-primary text-white shadow-sm"
            : "text-ink-secondary hover:text-ink-primary"
        }`}
      >
        <span>Inbox</span>
        {unreadCount > 0 ? (
          <span
            className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[0.6875rem] font-extrabold leading-none ${
              active === "inbox"
                ? "bg-coral-brand text-ink-primary"
                : "bg-violet-brand text-white"
            }`}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </Link>
      <Link
        href="/settings"
        aria-current={active === "settings" ? "page" : undefined}
        className={`inline-flex min-h-11 items-center justify-center rounded-full px-2 text-[0.875rem] font-extrabold transition-colors ${
          active === "settings"
            ? "bg-ink-primary text-white shadow-sm"
            : "text-ink-secondary hover:text-ink-primary"
        }`}
      >
        Settings
      </Link>
    </nav>
  );
}
