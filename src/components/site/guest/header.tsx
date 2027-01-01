import Link from "next/link";
import { waLink } from "./contact";

const NAV = [
  { anchor: "homes", label: "Homes" },
  { anchor: "booking", label: "How booking works" },
  { anchor: "questions", label: "Questions" },
];

/** A pane of glass floating over the page, so it reads on a photograph and on white alike. */
export function GuestHeader({ name, whatsapp, home, hasHomes }: { name: string; whatsapp: string; home: string; hasHomes: boolean }) {
  const wa = waLink(whatsapp);
  return (
    <header className="sticky top-0 z-40 p-2">
      <div className="glass mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 rounded-2xl pr-2 pl-4 sm:pl-6">
        <Link href={home} className="font-display min-w-0 truncate text-lg text-foreground sm:text-xl">
          {name}
        </Link>
        <nav aria-label="On this page" className="hidden gap-8 text-sm font-medium lg:flex">
          {NAV.filter((item) => hasHomes || item.anchor !== "homes").map((item) => (
            <Link key={item.anchor} href={`${home}#${item.anchor}`} className="text-foreground underline-offset-8 hover:underline">
              {item.label}
            </Link>
          ))}
        </nav>
        {wa ? (
          <a href={wa} rel="noopener noreferrer" className="btn btn-primary shrink-0">
            <span>WhatsApp<span className="hidden sm:inline"> the host</span></span>
          </a>
        ) : (
          hasHomes && (
            <Link href={`${home}#homes`} className="btn btn-primary shrink-0">
              See homes
            </Link>
          )
        )}
      </div>
    </header>
  );
}
