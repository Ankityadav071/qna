import Link from "next/link";

interface LegalFooterProps {
  extraLink?: { href: string; label: string };
}

export function LegalFooter({ extraLink }: LegalFooterProps) {
  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 pb-1 text-[0.8125rem] font-bold text-ink-primary">
      {extraLink ? (
        <>
          <Link
            href={extraLink.href}
            className="on-amber-focus inline-flex min-h-11 items-center px-1.5 underline decoration-ink-primary/50 underline-offset-4 hover:decoration-ink-primary"
          >
            {extraLink.label}
          </Link>
          <span aria-hidden="true" className="text-ink-primary/50">
            ·
          </span>
        </>
      ) : null}
      <Link
        href="/privacy"
        className="on-amber-focus inline-flex min-h-11 items-center px-1.5 underline decoration-ink-primary/50 underline-offset-4 hover:decoration-ink-primary"
      >
        Privacy
      </Link>
      <span aria-hidden="true" className="text-ink-primary/50">
        ·
      </span>
      <Link
        href="/terms"
        className="on-amber-focus inline-flex min-h-11 items-center px-1.5 underline decoration-ink-primary/50 underline-offset-4 hover:decoration-ink-primary"
      >
        Terms
      </Link>
      <span aria-hidden="true" className="text-ink-primary/50">
        ·
      </span>
      <Link
        href="/contact"
        className="on-amber-focus inline-flex min-h-11 items-center px-1.5 underline decoration-ink-primary/50 underline-offset-4 hover:decoration-ink-primary"
      >
        Contact
      </Link>
    </footer>
  );
}
