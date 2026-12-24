/** The mark is a letter A whose crossbar is a rising progress line. */
export default function Logo({ light = false, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden="true">
        <rect width="40" height="40" rx="11" fill={light ? '#4f46e5' : '#101b3f'} />
        <path d="M9 30 20 9l11 21" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m14.5 27 5-5 3.5 3 5-6.5" fill="none" stroke={light ? '#c7cbfe' : '#8b87ff'} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={`text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy-900'}`}>Aptivora</span>
    </span>
  )
}
