import { Navigate, Outlet, useLocation } from 'react-router-dom'
import LoadingScreen from '../components/common/LoadingScreen'
import { useAuth } from '../context/AuthContext'
import { homePathFor } from '../utils/roles'

// Only logged-in users (optionally only certain roles) may see the child routes.
export function ProtectedRoute({ allowedRoles }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />
  }
  return <Outlet />
}

// The login page is only for people who are NOT logged in.
export function PublicOnlyRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingScreen />
  if (user) {
    const home = homePathFor(user.role)
    const base = `/${home.split('/')[1]}`
    const from = location.state?.from?.pathname
    // Go back to the page they wanted, but only if their role may open it
    return <Navigate to={from?.startsWith(base) ? from : home} replace />
  }
  return <Outlet />
}