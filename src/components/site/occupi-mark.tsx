/** The small Occupi logo mark: a rounded tile with a door-and-roof glyph. */
export function OccupiMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" rx="6" fill="#0e1420" />
      <path d="M6 11.2 12 6l6 5.2V18H6z" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="10.2" y="13" width="3.6" height="5" rx="0.8" fill="#d99a1f" />
    </svg>
  );
}
