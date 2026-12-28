/** The Occupi mark: a house with its door lit. */
export function OccupiMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" fill="#0e5a43" />
      <path d="M7 15.2 16 7.5l9 7.7V25H7z" fill="#fff" />
      <path d="M13 25v-6.2a3 3 0 0 1 6 0V25z" fill="#f6b31a" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <OccupiMark className="size-7" />
      <span className="font-heading text-[1.375rem] leading-none font-bold">Occupi</span>
    </span>
  );
}
