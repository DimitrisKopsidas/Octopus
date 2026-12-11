// Self-contained report trigger button + modal for authenticated users.
import { useState } from 'react'
import { Check, Flag } from 'lucide-react'
import { useMe } from '../../hooks/queries'
import ReportQuestionModal from './ReportQuestionModal'

function ReportQuestionButton({ questionId, questionTitle, attemptId = null, className = '' }) {
  const { user } = useMe()
  const [open, setOpen] = useState(false)
  const [reportedIds, setReportedIds] = useState(() => new Set())

  if (!user || questionId == null) return null

  const alreadyReported = reportedIds.has(questionId)

  return (
    <>
      <button
        type="button"
        disabled={alreadyReported}
        onClick={() => setOpen(true)}
        title={alreadyReported ? 'Έχεις ήδη υποβάλει αναφορά για αυτή την ερώτηση' : 'Αναφορά προβλήματος στην ερώτηση'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
          alreadyReported
            ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 cursor-default'
            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-800 cursor-pointer'
        } ${className}`}
      >
        {alreadyReported ? <Check className="w-3.5 h-3.5" /> : <Flag className="w-3.5 h-3.5" />}
        <span>{alreadyReported ? 'Αναφέρθηκε' : 'Αναφορά'}</span>
      </button>

      <ReportQuestionModal
        open={open}
        onClose={() => setOpen(false)}
        questionId={questionId}
        questionTitle={questionTitle}
        attemptId={attemptId}
        onSubmitted={() => {
          setReportedIds((prev) => {
            const next = new Set(prev)
            next.add(questionId)
            return next
          })
        }}
      />
    </>
  )
}

export default ReportQuestionButton
