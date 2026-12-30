import Link from "next/link";
import { LinkPendingLabel } from "@/components/LinkPendingLabel";

interface AppTabsProps {
  active: "my-link" | "inbox" | "games" | "tiers" | "settings";
  unreadCount?: number;
}

export function AppTabs({ active, unreadCount = 0 }: AppTabsProps) {
  const itemClass = (isActive: boolean) =>
    `press-tactile inline-flex min-h-11 items-center justify-center gap-1 rounded-full px-1 text-[0.75rem] font-extrabold transition-colors ${
      isActive
        ? "bg-ink-primary text-white shadow-sm"
        : "text-ink-secondary hover:text-ink-primary"
    }`;

  return (
    <nav
      aria-label="Account sections"
      className="grid grid-cols-4 gap-1 rounded-full bg-white/95 p-1 shadow-[var(--shadow-note)]"
    >
      <Link
        href="/my-link"
        prefetch={true}
        aria-current={active === "my-link" ? "page" : undefined}
        className={itemClass(active === "my-link")}
      >
        <LinkPendingLabel>Questions</LinkPendingLabel>
      </Link>
      <Link
        href="/inbox"
        prefetch={true}
        aria-current={active === "inbox" ? "page" : undefined}
        className={itemClass(active === "inbox")}
      >
        <LinkPendingLabel>
          <span>Inbox</span>
          {unreadCount > 0 ? (
            <span
              className={`ml-1 inline-flex min-w-4.5 items-center justify-center rounded-full px-1 py-0.5 text-[0.625rem] font-extrabold leading-none ${
                active === "inbox"
                  ? "bg-coral-brand text-ink-primary"
                  : "bg-violet-brand text-white"
              }`}
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </LinkPendingLabel>
      </Link>
      <Link
        href="/games"
        prefetch={true}
        aria-current={active === "games" ? "page" : undefined}
        className={itemClass(active === "games")}
      >
        <LinkPendingLabel>Movies</LinkPendingLabel>
      </Link>
      <Link
        href="/tiers"
        prefetch={true}
        aria-current={active === "tiers" ? "page" : undefined}
        className={itemClass(active === "tiers")}
      >
        <LinkPendingLabel>Tiers</LinkPendingLabel>
      </Link>
    </nav>
  );
}
