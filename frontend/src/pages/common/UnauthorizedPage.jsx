import { ShieldAlert } from 'lucide-react'
import StatusPage from '../../components/common/StatusPage'
import { useAuth } from '../../context/AuthContext'
import { homePathFor } from '../../utils/roles'

export default function UnauthorizedPage() {
  const { user } = useAuth()
  return (
    <StatusPage
      icon={ShieldAlert}
      title="Access denied"
      message="You do not have permission to open that page."
      actionTo={user ? homePathFor(user.role) : '/login'}
      actionLabel={user ? 'Go to my dashboard' : 'Go to sign in'}
    />
  )
}