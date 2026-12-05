import { Link } from 'react-router-dom'
import { Building2, CheckCircle2,  Clock, Plane, Users, XCircle } from 'lucide-react'
import Button from '../../components/common/Button'
import DashboardFrame from '../../components/dashboard/DashboardFrame'
import MyLeaveCards from '../../components/dashboard/MyLeaveCards'
import OnLeaveList from '../../components/dashboard/OnLeaveList'
import StatCard from '../../components/dashboard/StatCard'
import useApiQuery from '../../hooks/useApiQuery'
import { getDashboard } from '../../services/dashboardService'

export default function AdminDashboard() {
  const query = useApiQuery(getDashboard, {})

  return (
    <DashboardFrame query={query} subtitle="The organization at a glance.">
      {(data) => {
        const org = data.organization
        return (
          <>
            {org.awaiting_hr_decision > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 text-amber-900">
                <p className="text-sm font-medium">
                  {org.awaiting_hr_decision} request(s) from managers or HR administrators are waiting for an HR decision.
                </p>
                <Link to="/admin/pending-approvals">
                  <Button>Review now</Button>
                </Link>
              </div>
            )}

            <section>
              <h3 className="mb-3 font-semibold text-slate-900">Organization</h3>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <StatCard icon={Users} label="Total employees" value={org.total_employees} hint="active accounts" to="/admin/employees" />
                <StatCard icon={Building2} label="Total departments" value={org.total_departments} hint="active" to="/admin/departments" />
                <StatCard
                  icon={Clock}
                  label="Pending applications"
                  value={org.pending_applications}
                  tone="amber"
                  to="/admin/applications"
                />
                <StatCard
                  icon={CheckCircle2}
                  label="Approved applications"
                  value={org.approved_applications}
                  hint={`starting in ${data.year}`}
                  tone="green"
                  to="/admin/applications"
                />
                <StatCard
                  icon={XCircle}
                  label="Rejected applications"
                  value={org.rejected_applications}
                  hint={`starting in ${data.year}`}
                  tone="red"
                  to="/admin/applications"
                />
                <StatCard
                  icon={Plane}
                  label="Employees on leave"
                  value={org.on_leave_today_count}
                  hint="today"
                  tone="slate"
                  to="/admin/calendar"
                />
              </div>
            </section>

            <OnLeaveList items={data.on_leave_today} count={org.on_leave_today_count} />
            <MyLeaveCards leave={data.my_leave} year={data.year} title="Your own leave" />
          </>
        )
      }}
    </DashboardFrame>
  )
}