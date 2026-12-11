// Self-contained report trigger button + modal for authenticated users.
import { useState } from 'react'
import { Flag } from 'lucide-react'
import { useMe } from '../../hooks/queries'
import ReportQuestionModal from './ReportQuestionModal'

function ReportQuestionButton({ questionId, questionTitle, attemptId = null, className = '' }) {
  const { user } = useMe()
  const [open, setOpen] = useState(false)

  if (!user || questionId == null) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Αναφορά προβλήματος στην ερώτηση"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-800 transition-colors cursor-pointer ${className}`}
      >
        <Flag className="w-3.5 h-3.5" />
        <span>Αναφορά</span>
      </button>

      <ReportQuestionModal
        open={open}
        onClose={() => setOpen(false)}
        questionId={questionId}
        questionTitle={questionTitle}
        attemptId={attemptId}
      />
    </>
  )
}

export default ReportQuestionButton
