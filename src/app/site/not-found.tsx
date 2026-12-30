import Link from "next/link";
import { getSiteBase } from "@/lib/site/context";

export default async function SiteNotFound() {
  const base = await getSiteBase();
  return (
    <main className="mx-auto grid min-h-[60vh] max-w-md place-items-center px-6 text-center">
      <div>
        <h1 className="text-4xl text-foreground">Page not found</h1>
        <p className="mt-3 text-muted-foreground">This home is not listed here, or the address has changed.</p>
        <Link href={base || "/"} className="btn btn-primary mt-6">See all homes</Link>
      </div>
    </main>
  );
}
