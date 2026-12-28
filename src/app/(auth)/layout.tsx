import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-theme flex min-h-screen flex-col items-center justify-center p-4">
      <Link href="/" className="mb-6 text-lg font-semibold">Occupi</Link>
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm">{children}</div>
    </div>
  );
}
