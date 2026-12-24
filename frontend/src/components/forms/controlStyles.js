// One look for every plain control, so form fields, filters, selects and text areas all match.
const BASE =
  'rounded-lg border bg-card text-fg outline-none transition-colors placeholder:text-placeholder focus:ring-2 disabled:bg-surface-2 disabled:text-fg-3'
const VALID = 'border-line-input hover:border-fg-3 focus:border-accent-mark focus:ring-accent-mark/25'
const INVALID = 'border-danger-dot focus:ring-danger-dot/25'

// The class list for a form field. multiline = a text area (height follows its rows).
export function fieldClass({ invalid = false, multiline = false } = {}) {
  return `w-full ${multiline ? 'px-3 py-2' : 'h-10 px-3'} text-sm ${BASE} ${invalid ? INVALID : VALID}`
}

export const controlClass = `h-10 px-3 text-sm ${BASE} ${VALID}`
export const filterControlClass = `h-9 px-3 text-[13.5px] ${BASE} ${VALID}`
export const textareaClass = `px-3 py-2 text-sm ${BASE} ${VALID}`