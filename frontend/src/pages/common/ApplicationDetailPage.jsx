import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import StatusBadge from '../../components/common/StatusBadge'
import ApplicationDetails from '../../components/leave/ApplicationDetails'
import HistoryTimeline from '../../components/leave/HistoryTimeline'
import { useAuth } from '../../context/AuthContext'
import useApiQuery from '../../hooks/useApiQuery'
import { cancelApplication, downloadAttachment, getApplication } from '../../services/leaveService'
import { getErrorMessage } from '../../utils/errors'
import { formatDateTime } from '../../utils/formatters'
import { leavePaths } from '../../utils/leave'

async function fetchApplication({ id }) {
  return getApplication(id)
}

export default function ApplicationDetailPage({ backTo, backLabel = 'Back to my applications' }) {
  const { id } = useParams()
  const { user } = useAuth()
  const paths = leavePaths(user.role)
  const { data: application, loading, error, reload } = useApiQuery(fetchApplication, { id })

  const [cancelOpen, setCancelOpen] = useState(false)
  const [remarks, setRemarks] = useState('')
  const [busy, setBusy] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const backLink = (
    <Link
      to={backTo ?? paths.list}
      className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-primary"
    >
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
            title="Could not open this application"
            message={error || 'It may not exist, or you may not have access to it.'}
          >
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          </EmptyState>
        </div>
      </div>
    )
  }

  const isOwn = application.employee.id === user.employee?.id
  const wasApproved = application.status === 'APPROVED'

  const handleCancel = async () => {
    setBusy(true)
    try {
      await cancelApplication(application.id, remarks)
      toast.success('The application has been cancelled.')
      setCancelOpen(false)
      setRemarks('')
      reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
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
                {!isOwn && <span className="font-normal text-slate-500"> · {application.employee.full_name}</span>}
              </h2>
              <p className="text-sm text-slate-500">Submitted {formatDateTime(application.created_at)}</p>
            </div>
            <div className="flex items-center gap-3">
              <StatusBadge status={application.status} />
              {application.can_cancel && (
                <Button variant="danger" onClick={() => setCancelOpen(true)}>
                  {isOwn ? 'Cancel request' : 'Cancel leave'}
                </Button>
              )}
            </div>
          </div>

          <ApplicationDetails application={application} onDownload={handleDownload} downloading={downloading} />
        </div>

        <HistoryTimeline history={application.history} />
      </div>

      <Modal open={cancelOpen} title="Cancel this application?" onClose={() => !busy && setCancelOpen(false)}>
        <p className="text-sm text-slate-600">
          {wasApproved
            ? 'This leave is approved. Cancelling it returns the days to the employee’s balance.'
            : 'The request will be withdrawn and the dates will be free again.'}
        </p>
        <label htmlFor="cancel-remarks" className="mb-1 mt-4 block text-sm font-medium text-slate-700">
          Reason (optional)
        </label>
        <textarea
          id="cancel-remarks"
          rows={3}
          maxLength={500}
          value={remarks}
          onChange={(event) => setRemarks(event.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
        />
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setCancelOpen(false)} disabled={busy}>
            Keep it
          </Button>
          <Button variant="danger" onClick={handleCancel} loading={busy}>
            Cancel application
          </Button>
        </div>
      </Modal>
    </div>
  )
}