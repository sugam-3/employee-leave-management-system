import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'
import { LogOut, X } from 'lucide-react'
import { initialsOf } from '../../utils/names'
import { ROLE_LABELS } from '../../utils/roles'
import Logo, { LogoMark } from '../common/Logo'
import Avatar from './Avatar'

// "collapsed" only applies from the lg breakpoint up. On phones the sidebar is a drawer and always full width.
export default function Sidebar({ navGroups, collapsed, open, onClose, onNavigate, user, onLogout }) {
  const closeRef = useRef(null)
  const displayName = user.employee?.full_name || user.email
  const hideWhenCollapsed = collapsed ? 'lg:hidden' : ''

  // Move keyboard focus into the drawer when it opens
  useEffect(() => {
    if (open) closeRef.current?.focus()
  }, [open])

  return (
    <aside
      id="app-sidebar"
      aria-label="Sidebar"
      className={`fixed inset-y-0 left-0 z-40 flex w-[15.5rem] max-w-[85vw] flex-col border-r border-sidebar-line bg-sidebar transition-[transform,width] duration-200 motion-reduce:transition-none lg:translate-x-0 ${
        open ? 'translate-x-0' : '-translate-x-full'
      } ${collapsed ? 'lg:w-[4.25rem]' : ''}`}
    >
      <div className={`flex h-14 items-center justify-between px-5 ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}>
        <Logo className={`text-sidebar-strong ${hideWhenCollapsed}`} />
        {collapsed && <LogoMark className="hidden text-sidebar-strong lg:block" />}
        <button
          ref={closeRef}
          className="rounded-lg p-1 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-strong lg:hidden"
          onClick={onClose}
          aria-label="Close menu"
        >
          <X size={18} />
        </button>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4 pt-2">
        {navGroups.map((group, index) => (
          <div key={group.label ?? `group-${index}`} className={index === 0 ? '' : `mt-6 ${collapsed ? 'lg:mt-3' : ''}`}>
            {collapsed && index > 0 && <div className="mx-2 mb-2 hidden border-t border-sidebar-line lg:block" />}
            {group.label && (
              <p className={`px-2.5 pb-1.5 text-xs font-medium text-sidebar-muted ${hideWhenCollapsed}`}>
                {group.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map(({ label, to, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    onClick={onNavigate}
                    title={collapsed ? label : undefined}
                    className={({ isActive }) =>
                      `group relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13.5px] transition-colors ${
                        collapsed ? 'lg:justify-center lg:px-0 lg:py-2' : ''
                      } ${
                        isActive
                          ? 'bg-sidebar-active font-medium text-sidebar-strong before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-accent-mark'
                          : 'text-sidebar-fg hover:bg-sidebar-hover hover:text-sidebar-strong'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          size={16}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className={isActive ? 'text-accent-mark' : 'text-sidebar-muted group-hover:text-sidebar-fg'}
                        />
                        <span className={collapsed ? 'lg:sr-only' : ''}>{label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className={`border-t border-sidebar-line px-4 py-3 ${collapsed ? 'lg:px-2' : ''}`}>
        <div className={`flex items-center gap-3 ${collapsed ? 'lg:flex-col lg:gap-2' : ''}`}>
          <Avatar initials={initialsOf(displayName)} onDark title={displayName} />
          <div className={`min-w-0 flex-1 ${hideWhenCollapsed}`}>
            <p className="truncate text-[13px] font-medium text-sidebar-strong">{displayName}</p>
            <p className="text-xs text-sidebar-muted">{ROLE_LABELS[user.role]}</p>
          </div>
          <button
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
            className="rounded-lg p-1.5 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-strong"
          >
            <LogOut size={16} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </aside>
  )
}