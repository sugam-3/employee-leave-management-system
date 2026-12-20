import { useCallback, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { toast } from 'react-toastify'
import { useAuth } from '../../context/AuthContext'
import usePersistentFlag from '../../hooks/usePersistentFlag'
import { pageTitle } from '../../utils/pageTitles'
import Sidebar from '../layout/Sidebar'
import TopBar from '../layout/TopBar'

export default function AppShell({ navGroups, portalName }) {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = usePersistentFlag('elms-sidebar-collapsed', false)
  const menuButtonRef = useRef(null)

  const base = `/${pathname.split('/')[1]}` // /employee, /manager or /admin
  const title = pageTitle(pathname)

  // Closing by a link click: the page changes anyway, so keep focus where the browser puts it
  const closeAfterNavigation = useCallback(() => setDrawerOpen(false), [])
  // Closing by Escape, the X or the backdrop: give focus back to the button that opened the drawer
  const closeAndRestoreFocus = useCallback(() => {
    setDrawerOpen(false)
    menuButtonRef.current?.focus()
  }, [])

  // Escape closes the drawer, and the page behind it stops scrolling while it is open
  useEffect(() => {
    if (!drawerOpen) return undefined
    const onKey = (event) => event.key === 'Escape' && closeAndRestoreFocus()
    window.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [drawerOpen, closeAndRestoreFocus])

  // A new page starts at the top
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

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

      {drawerOpen && (
        <div className="fixed inset-0 z-30 bg-overlay lg:hidden" onClick={closeAndRestoreFocus} aria-hidden="true" />
      )}

      <Sidebar
        navGroups={navGroups}
        collapsed={collapsed}
        open={drawerOpen}
        onClose={closeAndRestoreFocus}
        onNavigate={closeAfterNavigation}
        user={user}
        onLogout={handleLogout}
      />

      <div
        className={`transition-[padding] duration-200 motion-reduce:transition-none ${
          collapsed ? 'lg:pl-[4.25rem]' : 'lg:pl-[15.5rem]'
        }`}
      >
        <TopBar
          portalName={portalName}
          title={title}
          sidebarCollapsed={collapsed}
          onOpenMenu={() => setDrawerOpen(true)}
          onToggleSidebar={() => setCollapsed((current) => !current)}
          menuButtonRef={menuButtonRef}
          user={user}
          base={base}
          onLogout={handleLogout}
        />

        <main id="main-content" className="px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1240px]">
            <h1 className="mb-6 text-[1.75rem] leading-tight text-fg">{title}</h1>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}