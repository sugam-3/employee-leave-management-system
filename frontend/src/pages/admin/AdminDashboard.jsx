import { Link } from 'react-router-dom'
import { buttonClass } from '../../components/common/buttonStyles'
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
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning-line bg-warning-bg px-4 py-3 text-warning-fg"
              >
                <p className="text-sm font-medium">
                  {org.awaiting_hr_decision} request(s) from managers or HR administrators are waiting for an HR
                  decision.
                </p>
                <Link to="/admin/pending-approvals" className={buttonClass({ size: 'sm' })}>
                  Review now
                </Link>
              </div>
            )}

            <section>
              <h2 className="mb-3 text-[15px] font-semibold text-fg">Organization</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <StatCard label="Total employees" value={org.total_employees} hint="active accounts" to="/admin/employees" />
                <StatCard label="Total departments" value={org.total_departments} hint="active" to="/admin/departments" />
                <StatCard
                  label="Pending applications"
                  value={org.pending_applications}
                  tone="amber"
                  to="/admin/applications"
                />
                <StatCard
                  label="Approved applications"
                  value={org.approved_applications}
                  hint={`starting in ${data.year}`}
                  tone="green"
                  to="/admin/applications"
                />
                <StatCard
                  label="Rejected applications"
                  value={org.rejected_applications}
                  hint={`starting in ${data.year}`}
                  tone="red"
                  to="/admin/applications"
                />
                <StatCard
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