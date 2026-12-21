import { ChevronLeft, ChevronRight } from 'lucide-react'
import Button from '../common/Button'

export default function Pagination({ page, pageSize, count, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize))
  const from = count === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, count)

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-fg-2 sm:flex-row">
      <p>
        Showing {from}-{to} of {count}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft size={15} aria-hidden="true" /> Previous
        </Button>
        <span>
          Page {page} of {totalPages}
        </span>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Next <ChevronRight size={15} aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}