/** A casino chip, drawn (no emoji in the interface). Decorative: the text next to it says what it is. */
export function Jeton({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <circle cx="16" cy="16" r="15" fill="#f59e0b" />
      <circle cx="16" cy="16" r="15" fill="none" stroke="#14172b" strokeWidth="5" strokeDasharray="5.9 5.9" />
      <circle cx="16" cy="16" r="9.5" fill="#fff7e6" stroke="#b45309" strokeWidth="1.5" />
      <path d="M16 10.5l1.6 3.6 3.9.4-2.9 2.6.8 3.9-3.4-2-3.4 2 .8-3.9-2.9-2.6 3.9-.4z" fill="#b45309" />
    </svg>
  );
}
