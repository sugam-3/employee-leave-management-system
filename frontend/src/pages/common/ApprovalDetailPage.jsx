import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, X } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import Notice from '../../components/common/Notice'
import Panel from '../../components/common/Panel'
import { LoadingBlock } from '../../components/common/QueryStates'
import StatusBadge from '../../components/common/StatusBadge'
import SummaryList from '../../components/common/SummaryList'
import { textareaClass } from '../../components/forms/controlStyles'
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

// The employee's balance for this leave type and year, so the reviewer can decide with the facts
function BalancePanel({ application }) {
  const { balance } = application
  const year = application.start_date.slice(0, 4)
  const tooLow = balance?.remaining_after_approval != null && Number(balance.remaining_after_approval) < 0

  const rows = balance
    ? [
        { label: 'Allocated', value: formatDays(balance.allocated_days) },
        { label: 'Used', value: formatDays(balance.used_days) },
        { label: 'Remaining', value: formatDays(balance.remaining_days), strong: true },
        { label: 'Pending (all requests)', value: formatDays(balance.pending_days) },
        ...(balance.remaining_after_approval != null
          ? [
              {
                label: 'Remaining after approving this request',
                value: formatDays(balance.remaining_after_approval),
                strong: true,
                danger: tooLow,
              },
            ]
          : []),
      ]
    : []

  return (
    <Panel title={`${application.leave_type.name} balance for ${year}`} className="h-fit lg:sticky lg:top-20">
      {!application.leave_type.is_paid && (
        <p className="text-sm text-fg-2">Unpaid leave does not use a leave balance.</p>
      )}

      {application.leave_type.is_paid && !balance && (
        <Notice tone="warning">
          No balance has been allocated for this year. Approval will be blocked until HR allocates one.
        </Notice>
      )}

      {balance && (
        <>
          <SummaryList rows={rows} />
          {tooLow && (
            <Notice tone="danger" className="mt-3">
              The balance is not enough for this request, so approving it will be blocked. Reject it, or ask HR to
              adjust the balance.
            </Notice>
          )}
        </>
      )}
    </Panel>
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
    <Link to={backTo} className="mb-4 inline-flex items-center gap-1 text-[13px] text-fg-2 hover:text-fg">
      <ArrowLeft size={15} aria-hidden="true" /> {backLabel}
    </Link>
  )

  if (!application && loading) return <LoadingBlock label="Loading..." className="py-20" />

  if (!application) {
    return (
      <div>
        {backLink}
        <Panel padded={false}>
          <EmptyState
            title="Could not open this request"
            message={error || 'It may not exist, or it may not be one of yours to review.'}
          >
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          </EmptyState>
        </Panel>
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
    <div className="mx-auto max-w-5xl">
      {backLink}

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel
            padded={false}
            title={
              <>
                {application.leave_type.name}
                <span className="font-normal text-fg-2"> · {application.employee.full_name}</span>
              </>
            }
            description={`Submitted ${formatDateTime(application.created_at)}`}
            actions={
              <>
                <StatusBadge status={application.status} />
                {application.can_review && (
                  <>
                    <Button onClick={() => setDecision('approve')}>
                      <Check size={16} aria-hidden="true" /> Approve
                    </Button>
                    <Button variant="danger" onClick={() => setDecision('reject')}>
                      <X size={16} aria-hidden="true" /> Reject
                    </Button>
                  </>
                )}
              </>
            }
          >
            {isPending && !application.can_review && (
              <div className="px-5 pt-4">
                <Notice>You can view this request, but it is decided by someone else.</Notice>
              </div>
            )}
            <ApplicationDetails application={application} onDownload={handleDownload} downloading={downloading} />
          </Panel>

          <HistoryTimeline history={application.history} />
        </div>

        <BalancePanel application={application} />
      </div>

      <Modal
        open={Boolean(decision)}
        title={decision === 'approve' ? 'Approve this request?' : 'Reject this request?'}
        onClose={closeDecision}
      >
        <p className="text-sm text-fg-2">
          {application.employee.full_name} · {application.leave_type.name} · {formatDays(application.total_days)}{' '}
          working day(s)
          {decision === 'approve' && '. The days will be deducted from their balance.'}
          {decision === 'reject' && '. Their balance will not change.'}
        </p>

        <label htmlFor="decision-remarks" className="mb-1 mt-4 block text-sm font-medium text-fg">
          Remarks{' '}
          {decision === 'reject' ? <span className="text-danger-solid">* (required)</span> : '(optional)'}
        </label>
        <textarea
          id="decision-remarks"
          rows={3}
          maxLength={500}
          value={remarks}
          onChange={(event) => setRemarks(event.target.value)}
          aria-invalid={Boolean(remarksError)}
          className={`w-full ${textareaClass} ${remarksError ? 'border-danger-dot!' : ''}`}
        />
        {remarksError && <p className="mt-1 text-[13px] text-danger-fg">{remarksError}</p>}
        {submitError && (
          <Notice tone="danger" className="mt-3">
            {submitError}
          </Notice>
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