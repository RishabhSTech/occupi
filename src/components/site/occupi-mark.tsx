/** A blue octopus. A stand-in drawn for Occupi: swap this file and app/icon.svg for the real logo. */
export function OccupiMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <g fill="none" stroke="#1e55d6" strokeWidth="5.4" strokeLinecap="round">
        <path d="M13 27c-.5 7-3 9.5-8.5 8.5" />
        <path d="M19.5 30c0 6.5-1.500 10.500-6 13" />
        <path d="M28.500 30c0 6.500 1.500 10.500 6 13" />
        <path d="M35 27c.5 7 3 9.5 8.5 8.5" />
      </g>
      <path d="M24 3C14.600 3 8.500 10 8.500 19.500c0 8.800 5.200 14 15.500 14s15.500-5.200 15.500-14C39.500 10 33.400 3 24 3z" fill="#1e55d6" />
      <ellipse cx="18.200" cy="20" rx="3.600" ry="4.200" fill="#fff" />
      <ellipse cx="29.800" cy="20" rx="3.600" ry="4.200" fill="#fff" />
      <circle cx="18.900" cy="20.800" r="1.900" fill="#0a1f55" />
      <circle cx="29.100" cy="20.800" r="1.900" fill="#0a1f55" />
      <ellipse cx="16" cy="10.500" rx="4" ry="2.200" transform="rotate(-35 16 10.500)" fill="#fff" opacity=".28" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <OccupiMark className="size-9" />
      <span className="text-[1.625rem] leading-none font-bold tracking-[-0.04em]">occupi</span>
    </span>
  );
}
