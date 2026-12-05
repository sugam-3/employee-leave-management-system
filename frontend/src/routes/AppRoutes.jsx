import { Navigate, Route, Routes } from 'react-router-dom'
import LoadingScreen from '../components/common/LoadingScreen'
import { useAuth } from '../context/AuthContext'
import AdminLayout from '../layouts/AdminLayout'
import AuthLayout from '../layouts/AuthLayout'
import EmployeeLayout from '../layouts/EmployeeLayout'
import ManagerLayout from '../layouts/ManagerLayout'
import AdminDashboard from '../pages/admin/AdminDashboard'
import AllApplicationsPage from '../pages/admin/AllApplicationsPage'
import DepartmentsPage from '../pages/admin/DepartmentsPage'
import EmployeeFormPage from '../pages/admin/EmployeeFormPage'
import EmployeesPage from '../pages/admin/EmployeesPage'
import HolidaysPage from '../pages/admin/HolidaysPage'
import LeaveBalancesPage from '../pages/admin/LeaveBalancesPage'
import LeaveTypesPage from '../pages/admin/LeaveTypesPage'
import ReportsPage from '../pages/admin/ReportsPage'
import SettingsPage from '../pages/admin/SettingsPage'
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage'
import LoginPage from '../pages/auth/LoginPage'
import ResetPasswordPage from '../pages/auth/ResetPasswordPage'
import ApplicationDetailPage from '../pages/common/ApplicationDetailPage'
import ApplyLeavePage from '../pages/common/ApplyLeavePage'
import ApprovalDetailPage from '../pages/common/ApprovalDetailPage'
import ApprovalHistoryPage from '../pages/common/ApprovalHistoryPage'
import CalendarPage from '../pages/common/CalendarPage'
import ChangePasswordPage from '../pages/common/ChangePasswordPage'
import MyApplicationsPage from '../pages/common/MyApplicationsPage'
import MyBalancePage from '../pages/common/MyBalancePage'
import NotFoundPage from '../pages/common/NotFoundPage'
import NotificationsPage from '../pages/common/NotificationsPage'
import PendingApprovalsPage from '../pages/common/PendingApprovalsPage'
import ProfilePage from '../pages/common/ProfilePage'
import UnauthorizedPage from '../pages/common/UnauthorizedPage'
import EmployeeDashboard from '../pages/employee/EmployeeDashboard'
import ManagerDashboard from '../pages/manager/ManagerDashboard'
import TeamPage from '../pages/manager/TeamPage'
import { homePathFor, ROLES } from '../utils/roles'
import { ProtectedRoute, PublicOnlyRoute } from './ProtectedRoute'

function RootRedirect() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  return <Navigate to={user ? homePathFor(user.role) : '/login'} replace />
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />

      {/* Public pages */}
      <Route element={<AuthLayout />}>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>
      <Route path="/unauthorized" element={<UnauthorizedPage />} />
      <Route path="/not-found" element={<NotFoundPage />} />

      {/* Employee area */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.EMPLOYEE]} />}>
        <Route path="/employee" element={<EmployeeLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<EmployeeDashboard />} />
          <Route path="apply-leave" element={<ApplyLeavePage />} />
          <Route path="applications" element={<MyApplicationsPage />} />
          <Route path="applications/:id" element={<ApplicationDetailPage />} />
          <Route path="leave-balance" element={<MyBalancePage />} />
          <Route path="calendar" element={<CalendarPage mode="my" />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />
        </Route>
      </Route>

      {/* Manager area */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.MANAGER]} />}>
        <Route path="/manager" element={<ManagerLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<ManagerDashboard />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="team-calendar" element={<CalendarPage mode="team" />} />
          <Route path="pending-approvals" element={<PendingApprovalsPage />} />
          <Route path="approvals/:id" element={<ApprovalDetailPage />} />
          <Route path="approval-history" element={<ApprovalHistoryPage />} />
          <Route path="apply-leave" element={<ApplyLeavePage />} />
          <Route path="my-applications" element={<MyApplicationsPage />} />
          <Route path="my-applications/:id" element={<ApplicationDetailPage />} />
          <Route path="leave-balance" element={<MyBalancePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />
        </Route>
      </Route>

      {/* HR admin area */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.HR_ADMIN]} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="employees" element={<EmployeesPage />} />
          <Route path="employees/create" element={<EmployeeFormPage />} />
          <Route path="employees/:id" element={<EmployeeFormPage />} />
          <Route path="departments" element={<DepartmentsPage />} />
          <Route path="leave-types" element={<LeaveTypesPage />} />
          <Route path="leave-balances" element={<LeaveBalancesPage />} />
          <Route path="applications" element={<AllApplicationsPage />} />
          <Route
            path="applications/:id"
            element={<ApplicationDetailPage backTo="/admin/applications" backLabel="Back to all applications" />}
          />
          <Route path="pending-approvals" element={<PendingApprovalsPage />} />
          <Route path="approvals/:id" element={<ApprovalDetailPage />} />
          <Route path="approval-history" element={<ApprovalHistoryPage />} />
          <Route path="calendar" element={<CalendarPage mode="organization" />} />
          <Route path="holidays" element={<HolidaysPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="apply-leave" element={<ApplyLeavePage />} />
          <Route path="my-applications" element={<MyApplicationsPage />} />
          <Route path="my-applications/:id" element={<ApplicationDetailPage />} />
          <Route path="leave-balance" element={<MyBalancePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}