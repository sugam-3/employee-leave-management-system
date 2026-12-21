import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, Wallet } from 'lucide-react'
import { buttonClass } from '../../components/common/buttonStyles'
import EmptyState from '../../components/common/EmptyState'
import Panel from '../../components/common/Panel'
import { ErrorBlock, LoadingBlock } from '../../components/common/QueryStates'
import { filterControlClass } from '../../components/forms/controlStyles'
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
    <div className="rounded-xl border border-line bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-fg">{balance.leave_type.name}</h2>
        {unpaid && (
          <span className="rounded-full border border-neutral-line bg-neutral-bg px-2 py-0.5 text-xs text-neutral-fg">
            Unpaid
          </span>
        )}
      </div>

      {unpaid ? (
        <>
          <p className="mt-4 text-[1.75rem] font-semibold leading-none text-fg tabular-nums">
            {formatDays(balance.used_days)}
          </p>
          <p className="mt-1 text-sm text-fg-2">day(s) taken this year</p>
          <p className="mt-3 text-xs text-fg-2">Unpaid leave has no balance limit.</p>
        </>
      ) : (
        <>
          <p className="mt-4 text-[1.75rem] font-semibold leading-none text-fg tabular-nums">
            {formatDays(balance.available_days)}
          </p>
          <p className="mt-1 text-sm text-fg-2">day(s) you can still request</p>

          <div
            role="img"
            aria-label={`${formatDays(balance.used_days)} used and ${formatDays(balance.pending_days)} pending, out of ${formatDays(balance.allocated_days)} allocated`}
            className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-surface-2"
          >
            <div className="bg-accent-mark" style={{ width: `${usedPercent}%` }} />
            <div className="bg-warning-dot" style={{ width: `${pendingPercent}%` }} />
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div>
              <dt className="text-fg-2">Allocated</dt>
              <dd className="font-semibold text-fg tabular-nums">{formatDays(balance.allocated_days)}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-fg-2">
                <span className="h-1.5 w-1.5 rounded-full bg-accent-mark" aria-hidden="true" />
                Used
              </dt>
              <dd className="font-semibold text-fg tabular-nums">{formatDays(balance.used_days)}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-fg-2">
                <span className="h-1.5 w-1.5 rounded-full bg-warning-dot" aria-hidden="true" />
                Pending
              </dt>
              <dd className="font-semibold text-fg tabular-nums">{formatDays(balance.pending_days)}</dd>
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
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[13.5px] text-fg-2">
          <label htmlFor="balance-year">Year</label>
          <select
            id="balance-year"
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
            className={filterControlClass}
          >
            {YEARS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <Link to={paths.apply} className={buttonClass()}>
          <CalendarPlus size={16} aria-hidden="true" /> Apply for leave
        </Link>
      </div>

      {!data && loading && <LoadingBlock label="Loading balances..." />}

      {error && (
        <Panel padded={false}>
          <ErrorBlock message={error} onRetry={reload} />
        </Panel>
      )}

      {!error && data && balances.length === 0 && (
        <Panel padded={false}>
          <EmptyState
            icon={Wallet}
            title={`No leave balances for ${year}`}
            message="HR has not allocated leave for this year yet."
          />
        </Panel>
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