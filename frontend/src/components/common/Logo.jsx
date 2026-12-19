// Three bars of different lengths: leave periods on a planner.
export default function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
        <rect x="1" y="4" width="17" height="5" rx="2.5" fill="var(--color-blue-600)" />
        <rect x="8" y="11.5" width="19" height="5" rx="2.5" fill="var(--color-blue-400)" />
        <rect x="4" y="19" width="12" height="5" rx="2.5" fill="var(--color-blue-200)" />
      </svg>
      <span className="font-display text-[1.0625rem] font-semibold tracking-tight text-slate-900">ELMS</span>
    </span>
  )
}