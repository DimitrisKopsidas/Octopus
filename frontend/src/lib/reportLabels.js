// Greek labels, colors & filter options for question reports (student modal + Control Panel pool).

export const REPORT_REASONS = [
  {
    value: 'WRONG_ANSWER',
    label: 'Λάθος σωστή απάντηση',
    description: 'Άλλη επιλογή θα έπρεπε να είναι σημειωμένη ως σωστή.',
    tone: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900/70',
  },
  {
    value: 'TYPO',
    label: 'Τυπογραφικό / Ορθογραφικό',
    description: 'Λάθος σε λέξη, σύμβολο ή αρίθμηση στην ερώτηση/επιλογές.',
    tone: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900/70',
  },
  {
    value: 'UNCLEAR',
    label: 'Ασαφής διατύπωση',
    description: 'Η εκφώνηση ή οι απαντήσεις δεν είναι κατανοητές.',
    tone: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-900/70',
  },
  {
    value: 'IMAGE_ISSUE',
    label: 'Πρόβλημα με εικόνα',
    description: 'Η εικόνα δεν φορτώνει, είναι θολή ή λείπει.',
    tone: 'bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-900/70',
  },
  {
    value: 'DUPLICATE',
    label: 'Διπλή ερώτηση',
    description: 'Η ίδια ερώτηση υπάρχει ήδη στο μάθημα.',
    tone: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-900/70',
  },
  {
    value: 'OTHER',
    label: 'Άλλο',
    description: 'Οποιαδήποτε άλλη παρατήρηση για την ερώτηση.',
    tone: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
]

export const REPORT_STATUSES = {
  OPEN: {
    value: 'OPEN',
    label: 'Ανοιχτή',
    plural: 'Ανοιχτές',
    tone: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  IN_PROGRESS: {
    value: 'IN_PROGRESS',
    label: 'Σε εξέλιξη',
    plural: 'Σε εξέλιξη',
    tone: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
  RESOLVED: {
    value: 'RESOLVED',
    label: 'Επιλυμένη',
    plural: 'Επιλυμένες',
    tone: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  DISMISSED: {
    value: 'DISMISSED',
    label: 'Απορρίφθηκε',
    plural: 'Απορριφθείσες',
    tone: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700',
  },
}

const REASON_MAP = Object.fromEntries(REPORT_REASONS.map((r) => [r.value, r]))

export function getReasonMeta(code) {
  return REASON_MAP[code] || REPORT_REASONS[REPORT_REASONS.length - 1]
}

export function getStatusMeta(status) {
  return REPORT_STATUSES[status] || REPORT_STATUSES.OPEN
}

export function formatReportDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('el-GR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
