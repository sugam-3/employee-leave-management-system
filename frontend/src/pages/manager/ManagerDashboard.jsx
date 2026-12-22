import DashboardFrame from '../../components/dashboard/DashboardFrame'
import MyLeaveCards from '../../components/dashboard/MyLeaveCards'
import OnLeaveList from '../../components/dashboard/OnLeaveList'
import StatCard from '../../components/dashboard/StatCard'
import useApiQuery from '../../hooks/useApiQuery'
import { getDashboard } from '../../services/dashboardService'

export default function ManagerDashboard() {
  const query = useApiQuery(getDashboard, {})

  return (
    <DashboardFrame query={query} subtitle="Your team and your own leave.">
      {(data) => (
        <>
          <section>
            <h2 className="mb-3 text-[15px] font-semibold text-fg">Your team</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Total team members" value={data.team.team_members} to="/manager/team" />
              <StatCard
                label="Pending requests"
                value={data.team.pending_requests}
                hint="waiting for your decision"
                tone="amber"
                to="/manager/pending-approvals"
              />
              <StatCard
                label="Approved requests"
                value={data.team.approved_requests}
                hint={`starting in ${data.year}`}
                tone="green"
                to="/manager/approval-history"
              />
              <StatCard
                label="Employees on leave"
                value={data.team.on_leave_today_count}
                hint="today"
                tone="slate"
                to="/manager/team-calendar"
              />
            </div>
          </section>

          <OnLeaveList items={data.on_leave_today} count={data.team.on_leave_today_count} />
          <MyLeaveCards leave={data.my_leave} year={data.year} />
        </>
      )}
    </DashboardFrame>
  )
}