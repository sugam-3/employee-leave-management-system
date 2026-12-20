import { Outlet } from 'react-router-dom'
import Logo from '../components/common/Logo'
import ThemeToggle from '../components/common/ThemeToggle'

export default function AuthLayout() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="mb-8 text-fg">
        <Logo className="h-5" />
      </div>
      <main className="w-full max-w-[25rem] rounded-xl border border-line bg-card p-8 shadow-md">
        <Outlet />
      </main>
    </div>
  )
}