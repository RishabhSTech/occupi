import Link from "next/link";
import { SignOutButton } from "@/components/auth/sign-out-button";

export default function Forbidden() {
  return (
    <main className="oc-theme grid min-h-screen place-items-center bg-mist p-6">
      <div className="max-w-md">
        <h1 className="text-3xl sm:text-4xl">No access</h1>
        <p className="mt-3 text-lg">You are not a member of this business, or your role cannot open this page.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/start" className="btn btn-primary">Go to my business</Link>
          <SignOutButton className="btn btn-secondary" label="Sign in with another email" />
        </div>
      </div>
    </main>
  );
}
