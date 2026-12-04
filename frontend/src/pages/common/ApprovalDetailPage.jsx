import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Check, Info, Loader2, X } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import StatusBadge from '../../components/common/StatusBadge'
import ApplicationDetails from '../../components/leave/ApplicationDetails'
import HistoryTimeline from '../../components/leave/HistoryTimeline'
import { useAuth } from '../../context/AuthContext'
import useApiQuery from '../../hooks/useApiQuery'
import { approveRequest, getApproval, rejectRequest } from '../../services/approvalService'
import { downloadAttachment } from '../../services/leaveService'
import { getErrorMessage } from '../../utils/errors'
import { formatDateTime, formatDays } from '../../utils/formatters'
import { approvalPaths } from '../../utils/leave'

async function fetchApproval({ id }) {
  return getApproval(id)
}

function SummaryRow({ label, value, strong = false, danger = false }) {
  const tone = danger ? 'text-red-600' : strong ? 'text-slate-900' : 'text-slate-600'
  return (
    <div className={`flex justify-between py-1.5 text-sm ${strong ? 'font-semibold' : ''} ${tone}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

// The employee's balance for this leave type and year, so the reviewer can decide with the facts
function BalancePanel({ application }) {
  const { balance } = application
  const year = application.start_date.slice(0, 4)
  const tooLow = balance?.remaining_after_approval != null && Number(balance.remaining_after_approval) < 0

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <h3 className="font-semibold text-slate-900">
        {application.leave_type.name} balance for {year}
      </h3>

      {!application.leave_type.is_paid && (
        <p className="mt-3 text-sm text-slate-600">Unpaid leave does not use a leave balance.</p>
      )}

      {application.leave_type.is_paid && !balance && (
        <div className="mt-3 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 shrink-0" size={16} />
          <span>No balance has been allocated for this year. Approval will be blocked until HR allocates one.</span>
        </div>
      )}

      {balance && (
        <>
          <dl className="mt-3 divide-y divide-slate-100">
            <SummaryRow label="Allocated" value={formatDays(balance.allocated_days)} />
            <SummaryRow label="Used" value={formatDays(balance.used_days)} />
            <SummaryRow label="Remaining" value={formatDays(balance.remaining_days)} strong />
            <SummaryRow label="Pending (all requests)" value={formatDays(balance.pending_days)} />
            {balance.remaining_after_approval != null && (
              <SummaryRow
                label="Remaining after approving this request"
                value={formatDays(balance.remaining_after_approval)}
                strong
                danger={tooLow}
              />
            )}
          </dl>
          {tooLow && (
            <div className="mt-3 flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              <AlertTriangle className="mt-0.5 shrink-0" size={16} />
              <span>
                The balance is not enough for this request, so approving it will be blocked. Reject it, or ask
                HR to adjust the balance.
              </span>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default function ApprovalDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const paths = approvalPaths(user.role)
  const { data: application, loading, error, reload } = useApiQuery(fetchApproval, { id })

  const [decision, setDecision] = useState(null) // null, 'approve' or 'reject'
  const [remarks, setRemarks] = useState('')
  const [remarksError, setRemarksError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const isPending = application?.status === 'PENDING'
  const backTo = !application || isPending ? paths.pending : paths.history
  const backLabel = !application || isPending ? 'Back to pending approvals' : 'Back to approval history'
  const backLink = (
    <Link to={backTo} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-primary">
      <ArrowLeft size={16} /> {backLabel}
    </Link>
  )

  if (!application && loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500">
        <Loader2 className="mr-2 animate-spin" size={20} /> Loading...
      </div>
    )
  }

  if (!application) {
    return (
      <div>
        {backLink}
        <div className="rounded-2xl bg-white shadow-sm">
          <EmptyState
            title="Could not open this request"
            message={error || 'It may not exist, or it may not be one of yours to review.'}
          >
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          </EmptyState>
        </div>
      </div>
    )
  }

  const closeDecision = () => {
    if (busy) return
    setDecision(null)
    setRemarks('')
    setRemarksError('')
    setSubmitError('')
  }

  const confirmDecision = async () => {
    const text = remarks.trim()
    if (decision === 'reject' && !text) {
      setRemarksError('Please give a reason for rejecting this request.')
      return
    }

    setBusy(true)
    setRemarksError('')
    setSubmitError('')
    try {
      if (decision === 'approve') await approveRequest(application.id, text)
      else await rejectRequest(application.id, text)
      toast.success(decision === 'approve' ? 'Request approved.' : 'Request rejected.')
      navigate(paths.pending) // straight back to the queue
    } catch (err) {
      const fieldError = err.response?.data?.remarks
      if (fieldError) setRemarksError(Array.isArray(fieldError) ? fieldError[0] : fieldError)
      else setSubmitError(getErrorMessage(err))
      reload() // the request may have been decided meanwhile; show its real state
    } finally {
      setBusy(false)
    }
  }

  const handleDownload = async () => {
    setDownloading(true)
    try {
      await downloadAttachment(application.id)
    } catch {
      toast.error('Could not download the document.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      {backLink}

      <div className="space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {application.leave_type.name}
                <span className="font-normal text-slate-500"> · {application.employee.full_name}</span>
              </h2>
              <p className="text-sm text-slate-500">Submitted {formatDateTime(application.created_at)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={application.status} />
              {application.can_review && (
                <>
                  <Button onClick={() => setDecision('approve')}>
                    <Check size={16} /> Approve
                  </Button>
                  <Button variant="danger" onClick={() => setDecision('reject')}>
                    <X size={16} /> Reject
                  </Button>
                </>
              )}
            </div>
          </div>

          {isPending && !application.can_review && (
            <div className="mb-4 flex gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
              <Info className="mt-0.5 shrink-0" size={16} />
              <span>You can view this request, but it is decided by someone else.</span>
            </div>
          )}

          <ApplicationDetails application={application} onDownload={handleDownload} downloading={downloading} />
        </div>

        <BalancePanel application={application} />
        <HistoryTimeline history={application.history} />
      </div>

      <Modal
        open={Boolean(decision)}
        title={decision === 'approve' ? 'Approve this request?' : 'Reject this request?'}
        onClose={closeDecision}
      >
        <p className="text-sm text-slate-600">
          {application.employee.full_name} · {application.leave_type.name} ·{' '}
          {formatDays(application.total_days)} working day(s)
          {decision === 'approve' && '. The days will be deducted from their balance.'}
          {decision === 'reject' && '. Their balance will not change.'}
        </p>

        <label htmlFor="decision-remarks" className="mb-1 mt-4 block text-sm font-medium text-slate-700">
          Remarks {decision === 'reject' ? <span className="text-red-500">* (required)</span> : '(optional)'}
        </label>
        <textarea
          id="decision-remarks"
          rows={3}
          maxLength={500}
          value={remarks}
          onChange={(event) => setRemarks(event.target.value)}
          aria-invalid={Boolean(remarksError)}
          className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30 ${
            remarksError ? 'border-red-400' : 'border-slate-300 focus:border-primary'
          }`}
        />
        {remarksError && <p className="mt-1 text-xs text-red-600">{remarksError}</p>}
        {submitError && (
          <div className="mt-3 flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 shrink-0" size={16} />
            <span>{submitError}</span>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={closeDecision} disabled={busy}>
            Cancel
          </Button>
          <Button variant={decision === 'approve' ? 'primary' : 'danger'} onClick={confirmDecision} loading={busy}>
            {decision === 'approve' ? 'Approve request' : 'Reject request'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}