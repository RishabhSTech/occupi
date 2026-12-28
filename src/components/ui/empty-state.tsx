import Link from "next/link";

export function EmptyState({ message, action }: { message: string; action?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-input bg-card/60 px-6 py-8 text-center">
      {/* An unlit house: nothing here yet. */}
      <svg viewBox="0 0 32 32" className="size-10 text-input" aria-hidden>
        <path d="M5 14.5 16 5l11 9.5V27H5z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <path d="M12.5 27v-7a3.5 3.5 0 0 1 7 0v7" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
      <p className="mt-3 max-w-sm text-muted-foreground">{message}</p>
      {action && (
        <Link href={action.href} className="btn btn-primary mt-4">
          {action.label}
        </Link>
      )}
    </div>
  );
}
