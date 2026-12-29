import Link from "next/link";

export default function Forbidden() {
  return (
    <main className="oc-theme grid min-h-screen place-items-center bg-mist p-6">
      <div className="max-w-md">
        <h1 className="text-3xl sm:text-4xl">No access</h1>
        <p className="mt-3 text-lg">You are not a member of this business, or your role cannot open this page.</p>
        <Link href="/signin" className="btn btn-primary mt-6">Sign in with another email</Link>
      </div>
    </main>
  );
}
