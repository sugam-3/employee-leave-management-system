import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, Loader2, Wallet } from 'lucide-react'
import Button from '../../components/common/Button'
import EmptyState from '../../components/common/EmptyState'
import { useAuth } from '../../context/AuthContext'
import useApiQuery from '../../hooks/useApiQuery'
import { getMyBalances } from '../../services/leaveService'
import { formatDays } from '../../utils/formatters'
import { leavePaths } from '../../utils/leave'

const THIS_YEAR = new Date().getFullYear()
const YEARS = [THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1]

async function fetchMyBalances({ year }) {
  return getMyBalances(year)
}

function BalanceCard({ balance }) {
  const allocated = Number(balance.allocated_days)
  const used = Number(balance.used_days)
  const pending = Number(balance.pending_days)
  const usedPercent = allocated > 0 ? Math.min(100, (used / allocated) * 100) : 0
  const pendingPercent = allocated > 0 ? Math.min(100 - usedPercent, (pending / allocated) * 100) : 0
  const unpaid = !balance.leave_type.is_paid

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-slate-900">{balance.leave_type.name}</h3>
        {unpaid && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Unpaid</span>}
      </div>

      {unpaid ? (
        <>
          <p className="mt-4 text-3xl font-bold text-slate-900">{formatDays(balance.used_days)}</p>
          <p className="text-sm text-slate-500">day(s) taken this year</p>
          <p className="mt-3 text-xs text-slate-500">Unpaid leave has no balance limit.</p>
        </>
      ) : (
        <>
          <p className="mt-4 text-3xl font-bold text-primary">{formatDays(balance.available_days)}</p>
          <p className="text-sm text-slate-500">day(s) you can still request</p>

          <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="bg-primary" style={{ width: `${usedPercent}%` }} />
            <div className="bg-amber-400" style={{ width: `${pendingPercent}%` }} />
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <dt className="text-slate-500">Allocated</dt>
              <dd className="font-semibold text-slate-900">{formatDays(balance.allocated_days)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Used</dt>
              <dd className="font-semibold text-slate-900">{formatDays(balance.used_days)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Pending</dt>
              <dd className="font-semibold text-slate-900">{formatDays(balance.pending_days)}</dd>
            </div>
          </dl>
        </>
      )}
    </div>
  )
}

export default function MyBalancePage() {
  const { user } = useAuth()
  const paths = leavePaths(user.role)
  const [year, setYear] = useState(THIS_YEAR)
  const { data, loading, error, reload } = useApiQuery(fetchMyBalances, { year })
  const balances = data ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <label htmlFor="balance-year">Year</label>
          <select
            id="balance-year"
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
          >
            {YEARS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <Link to={paths.apply}>
          <Button>
            <CalendarPlus size={16} /> Apply for leave
          </Button>
        </Link>
      </div>

      {!data && loading && (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 animate-spin" size={20} /> Loading balances...
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="text-red-600">{error}</p>
          <Button variant="secondary" className="mt-3" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {!error && data && balances.length === 0 && (
        <div className="rounded-2xl bg-white shadow-sm">
          <EmptyState
            icon={Wallet}
            title={`No leave balances for ${year}`}
            message="HR has not allocated leave for this year yet."
          />
        </div>
      )}

      {!error && balances.length > 0 && (
        <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
          {balances.map((balance) => (
            <BalanceCard key={balance.id} balance={balance} />
          ))}
        </div>
      )}
    </div>
  )
}