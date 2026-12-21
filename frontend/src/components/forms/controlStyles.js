// One look for every plain control, so filters, selects and text areas match the form fields.
const BASE =
  'rounded-lg border border-slate-300 bg-card text-fg outline-none transition-colors hover:border-slate-400 focus:border-accent-mark focus:ring-2 focus:ring-accent-mark/25 disabled:bg-surface-2 disabled:text-fg-3'

export const controlClass = `h-10 px-3 text-sm ${BASE}`
export const filterControlClass = `h-9 px-3 text-[13.5px] ${BASE}`
export const textareaClass = `px-3 py-2 text-sm ${BASE}`