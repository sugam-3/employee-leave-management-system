import { CalendarCheck2 } from 'lucide-react'
import { Outlet } from 'react-router-dom'

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-1/2 flex-col justify-between bg-sidebar p-12 text-white lg:flex">
        <div className="flex items-center gap-3 text-xl font-semibold">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary">
            <CalendarCheck2 size={22} />
          </span>
          ELMS
        </div>
        <div>
          <h2 className="text-3xl font-bold leading-tight">
            Leave management,
            <br />
            without the paperwork.
          </h2>
          <p className="mt-4 max-w-md text-slate-400">
            Apply for leave, track balances and approve requests in one place.
          </p>
        </div>
        <p className="text-sm text-slate-500">Employee Leave Management System</p>
      </div>

      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-md">
          <Outlet />
        </div>
      </div>
    </div>
  )
}