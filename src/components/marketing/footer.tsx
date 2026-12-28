import Link from "next/link";

export function MarketingFooter() {
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-sm text-muted-foreground">
        <p>Occupi. Run your stays like a big brand.</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-4">
          <Link href="/pricing">Pricing</Link>
          <Link href="/signin">Sign in</Link>
          {support && <a href={`mailto:${support}`}>Contact us</a>}
        </nav>
      </div>
    </footer>
  );
}
