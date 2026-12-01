import { ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { homePathFor } from '../../utils/roles'

export default function UnauthorizedPage() {
  const { user } = useAuth()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <ShieldAlert className="text-amber-500" size={48} />
      <h1 className="mt-4 text-2xl font-bold text-slate-900">Access denied</h1>
      <p className="mt-2 text-slate-500">You do not have permission to open that page.</p>
      <Link
        to={user ? homePathFor(user.role) : '/login'}
        className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
      >
        {user ? 'Go to my dashboard' : 'Go to sign in'}
      </Link>
    </div>
  )
}