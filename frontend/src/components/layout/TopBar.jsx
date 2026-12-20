import { Menu, PanelLeft } from 'lucide-react'
import NotificationBell from '../common/NotificationBell'
import ThemeToggle from '../common/ThemeToggle'
import AccountMenu from './AccountMenu'

const ICON_BUTTON = 'rounded-lg p-1.5 text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg'

export default function TopBar({
  portalName,
  title,
  sidebarCollapsed,
  onOpenMenu,
  onToggleSidebar,
  menuButtonRef,
  user,
  base,
  onLogout,
}) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex items-center gap-2">
        {/* Phones and tablets: opens the drawer */}
        <button
          ref={menuButtonRef}
          onClick={onOpenMenu}
          aria-label="Open menu"
          aria-controls="app-sidebar"
          className={`${ICON_BUTTON} lg:hidden`}
        >
          <Menu size={20} />
        </button>
        {/* Desktop: collapses or expands the sidebar */}
        <button
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!sidebarCollapsed}
          aria-controls="app-sidebar"
          className={`${ICON_BUTTON} hidden lg:inline-flex`}
        >
          <PanelLeft size={18} strokeWidth={1.75} />
        </button>

        <nav aria-label="Breadcrumb" className="ml-1 text-[13px] text-fg-2">
          <span className="hidden sm:inline">
            {portalName}
            <span className="mx-1.5 text-fg-3" aria-hidden="true">
              /
            </span>
          </span>
          <span className="text-fg" aria-current="page">
            {title}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-1">
        <ThemeToggle />
        <NotificationBell />
        <AccountMenu user={user} base={base} onLogout={onLogout} />
      </div>
    </header>
  )
}