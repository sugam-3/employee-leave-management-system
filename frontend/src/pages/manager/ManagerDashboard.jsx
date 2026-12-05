import { CheckCircle2, ClipboardCheck, Plane, Users } from 'lucide-react'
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
            <h3 className="mb-3 font-semibold text-slate-900">Your team</h3>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard icon={Users} label="Total team members" value={data.team.team_members} to="/manager/team" />
              <StatCard
                icon={ClipboardCheck}
                label="Pending requests"
                value={data.team.pending_requests}
                hint="waiting for your decision"
                tone="amber"
                to="/manager/pending-approvals"
              />
              <StatCard
                icon={CheckCircle2}
                label="Approved requests"
                value={data.team.approved_requests}
                hint={`starting in ${data.year}`}
                tone="green"
                to="/manager/approval-history"
              />
              <StatCard
                icon={Plane}
                label="Employees on leave"
                value={data.team.on_leave_today_count}
                hint="today"
                tone="slate"
                to="/manager/team-calendar"
              />
            </div>
          </section>

          <OnLeaveList items={data.on_leave_today} count={data.team.on_leave_today_count} />
          <MyLeaveCards leave={data.my_leave} year={data.year} title="Your own leave" />
        </>
      )}
    </DashboardFrame>
  )
}