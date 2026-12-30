import Link from "next/link";

export function EmptyState({ message, action }: { message: string; action?: { href: string; label: string } }) {
  return (
    <div className="panel flex flex-wrap items-center justify-center gap-x-4 gap-y-3 !border-dashed px-4 py-6 text-center">
      <p className="max-w-md text-sm text-muted-foreground">{message}</p>
      {action && (
        <Link href={action.href} className="btn btn-secondary btn-sm">
          {action.label}
        </Link>
      )}
    </div>
  );
}
