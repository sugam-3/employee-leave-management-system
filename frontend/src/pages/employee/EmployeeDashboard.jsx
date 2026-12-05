import DashboardFrame from '../../components/dashboard/DashboardFrame'
import MyLeaveCards from '../../components/dashboard/MyLeaveCards'
import useApiQuery from '../../hooks/useApiQuery'
import { getDashboard } from '../../services/dashboardService'

export default function EmployeeDashboard() {
  const query = useApiQuery(getDashboard, {})

  return (
    <DashboardFrame query={query} subtitle="Your leave at a glance.">
      {(data) => <MyLeaveCards leave={data.my_leave} year={data.year} />}
    </DashboardFrame>
  )
}