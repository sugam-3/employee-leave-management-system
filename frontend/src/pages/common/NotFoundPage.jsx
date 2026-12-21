import { SearchX } from 'lucide-react'
import StatusPage from '../../components/common/StatusPage'
import { useAuth } from '../../context/AuthContext'
import { homePathFor } from '../../utils/roles'

export default function NotFoundPage() {
  const { user } = useAuth()
  return (
    <StatusPage
      icon={SearchX}
      title="Page not found"
      message="The page you are looking for does not exist."
      actionTo={user ? homePathFor(user.role) : '/login'}
      actionLabel={user ? 'Go to my dashboard' : 'Go to sign in'}
    />
  )
}