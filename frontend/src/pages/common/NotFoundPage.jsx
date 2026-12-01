import { SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { homePathFor } from '../../utils/roles'

export default function NotFoundPage() {
  const { user } = useAuth()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <SearchX className="text-slate-400" size={48} />
      <h1 className="mt-4 text-2xl font-bold text-slate-900">Page not found</h1>
      <p className="mt-2 text-slate-500">The page you are looking for does not exist.</p>
      <Link
        to={user ? homePathFor(user.role) : '/login'}
        className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
      >
        {user ? 'Go to my dashboard' : 'Go to sign in'}
      </Link>
    </div>
  )
}