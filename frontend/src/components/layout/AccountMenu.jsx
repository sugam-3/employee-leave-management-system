import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, KeyRound, LogOut, UserRound } from 'lucide-react'
import { initialsOf } from '../../utils/names'
import Avatar from './Avatar'

const ITEM = 'flex w-full items-center gap-2.5 px-4 py-2 text-[13.5px] text-fg hover:bg-surface-2'

export default function AccountMenu({ user, base, onLogout }) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef(null)
  const displayName = user.employee?.full_name || user.email

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const close = () => setOpen(false)

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        onClick={() => setOpen((current) => !current)}
        aria-label="Account menu"
        aria-expanded={open}
        aria-controls="account-menu"
        className="flex items-center gap-1.5 rounded-lg p-1 hover:bg-surface-2"
      >
        <Avatar initials={initialsOf(displayName)} />
        <ChevronDown size={14} className="text-fg-2" aria-hidden="true" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={close} aria-hidden="true" />
          <div
            id="account-menu"
            className="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-line bg-card py-1 shadow-lg"
          >
            <div className="border-b border-line px-4 py-2.5">
              <p className="truncate text-[13px] font-medium text-fg">{displayName}</p>
              <p className="truncate text-xs text-fg-2">{user.email}</p>
            </div>
            <Link to={`${base}/profile`} onClick={close} className={ITEM}>
              <UserRound size={15} strokeWidth={1.75} /> My profile
            </Link>
            <Link to={`${base}/change-password`} onClick={close} className={ITEM}>
              <KeyRound size={15} strokeWidth={1.75} /> Change password
            </Link>
            <button onClick={onLogout} className={ITEM}>
              <LogOut size={15} strokeWidth={1.75} /> Sign out
            </button>
          </div>
        </>
      )}
    </div>
  )
}