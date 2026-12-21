const SIZES = { md: 'h-[1.05rem]', lg: 'h-5' }

// className is for colour only; it takes its colour from the text colour around it.
export default function Logo({ size = 'md', className = '' }) {
  return (
    <svg viewBox="0 0 78 20" role="img" aria-label="ELMS" className={`w-auto ${SIZES[size]} ${className}`}>
      <path fill="currentColor" d="M0 0h12v3H3v14h9v3H0z" />
      <rect x="3" y="8.5" width="7" height="3" className="fill-accent-mark" />
      <path fill="currentColor" d="M20 0h3v17h9v3H20z" />
      <path fill="currentColor" d="M40 0h3.4L49 11l5.6-11H58v20h-3V5.8L50.2 15h-2.4L43 5.8V20h-3z" />
      <path fill="currentColor" d="M66 0h12v3h-9v5.5h9V20H66v-3h9v-5.5h-9z" />
    </svg>
  )
}

// The "E" on its own, for the collapsed sidebar
export function LogoMark({ className = '' }) {
  return (
    <svg viewBox="0 0 32 32" role="img" aria-label="ELMS" className={`h-8 w-8 ${className}`}>
      <rect width="32" height="32" rx="7" className="fill-sidebar-active" />
      <path fill="currentColor" d="M10 6h12v3H13v14h9v3H10z" />
      <rect x="13" y="14.5" width="7" height="3" className="fill-accent-mark" />
    </svg>
  )
}