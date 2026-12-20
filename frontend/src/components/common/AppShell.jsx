import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChevronDown, KeyRound, LogOut, Menu, UserRound, X } from 'lucide-react'
import { toast } from 'react-toastify'
import { useAuth } from '../../context/AuthContext'
import { pageTitle } from '../../utils/pageTitles'
import { ROLE_LABELS } from '../../utils/roles'
import Logo from './Logo'
import NotificationBell from './NotificationBell'
import ThemeToggle from './ThemeToggle'

function initialsOf(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function Avatar({ initials, onDark = false }) {
  return (
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-medium ${
        onDark
          ? 'border-sidebar-line bg-sidebar-hover text-sidebar-strong'
          : 'border-line-input bg-card text-fg'
      }`}
    >
      {initials}
    </span>
  )
}

export default function AppShell({ navGroups, portalName }) {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const base = `/${pathname.split('/')[1]}` // /employee, /manager or /admin
  const title = pageTitle(pathname)
  const displayName = user.employee?.full_name || user.email
  const initials = initialsOf(displayName)
  const closeSidebar = () => setSidebarOpen(false)

  const handleLogout = async () => {
    await logout() // the protected route then sends us to /login
    toast.success('You have been signed out.')
  }

  return (
    <div className="min-h-screen bg-surface">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:text-fg focus:shadow-md"
      >
        Skip to main content
      </a>

      {sidebarOpen && <div className="fixed inset-0 z-30 bg-overlay lg:hidden" onClick={closeSidebar} />}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[15.5rem] flex-col border-r border-sidebar-line bg-sidebar transition-transform lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between px-5">
          <Logo className="text-sidebar-strong" />
          <button
            className="rounded-lg p-1 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-strong lg:hidden"
            onClick={closeSidebar}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4 pt-2">
          {navGroups.map((group, index) => (
            <div key={group.label ?? `group-${index}`} className={index === 0 ? '' : 'mt-6'}>
              {group.label && (
                <p className="px-2.5 pb-1.5 text-xs font-medium text-sidebar-muted">{group.label}</p>
              )}
              <ul className="space-y-0.5">
                {group.items.map(({ label, to, icon: Icon }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      onClick={closeSidebar}
                      className={({ isActive }) =>
                        `group relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13.5px] transition-colors ${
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
                            className={
                              isActive ? 'text-accent-mark' : 'text-sidebar-muted group-hover:text-sidebar-fg'
                            }
                          />
                          {label}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="flex items-center gap-3 border-t border-sidebar-line px-4 py-3">
          <Avatar initials={initials} onDark />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-sidebar-strong">{displayName}</p>
            <p className="text-xs text-sidebar-muted">{ROLE_LABELS[user.role]}</p>
          </div>
          <button
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
            className="rounded-lg p-1.5 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-strong"
          >
            <LogOut size={16} strokeWidth={1.75} />
          </button>
        </div>
      </aside>

      <div className="lg:pl-[15.5rem]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              className="rounded-lg p-1 text-fg-2 hover:bg-surface-2 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <nav aria-label="Breadcrumb" className="text-[13px] text-fg-2">
              <span>{portalName}</span>
              <span className="mx-1.5 text-fg-3" aria-hidden="true">
                /
              </span>
              <span className="text-fg">{title}</span>
            </nav>
          </div>

          <div className="flex items-center gap-1">
            <ThemeToggle />
            <NotificationBell />
            <div className="relative">
              <button
                onClick={() => setMenuOpen((open) => !open)}
                aria-label="Account menu"
                className="flex items-center gap-1.5 rounded-lg p-1 hover:bg-surface-2"
              >
                <Avatar initials={initials} />
                <ChevronDown size={14} className="text-fg-2" aria-hidden="true" />
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-line bg-card py-1 shadow-lg">
                    <div className="border-b border-line px-4 py-2.5">
                      <p className="truncate text-[13px] font-medium text-fg">{displayName}</p>
                      <p className="truncate text-xs text-fg-2">{user.email}</p>
                    </div>
                    <Link
                      to={`${base}/profile`}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-[13.5px] text-fg hover:bg-surface-2"
                    >
                      <UserRound size={15} strokeWidth={1.75} /> My profile
                    </Link>
                    <Link
                      to={`${base}/change-password`}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-[13.5px] text-fg hover:bg-surface-2"
                    >
                      <KeyRound size={15} strokeWidth={1.75} /> Change password
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-[13.5px] text-fg hover:bg-surface-2"
                    >
                      <LogOut size={15} strokeWidth={1.75} /> Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1180px]">
            <h1 className="mb-6 text-[1.75rem] leading-tight text-fg">{title}</h1>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}