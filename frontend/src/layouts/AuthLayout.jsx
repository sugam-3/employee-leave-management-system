import { Outlet } from 'react-router-dom'
import Logo from '../components/common/Logo'

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-8">
        <Logo />
      </div>
      <main className="w-full max-w-[25rem] rounded-xl border border-slate-200 bg-white p-8 shadow-md">
        <Outlet />
      </main>
    </div>
  )
}