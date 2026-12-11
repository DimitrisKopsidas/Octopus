// Reusable student modal to report a question issue (/api/v2/questions/{id}/reports).
import { useState } from 'react'
import { AlertCircle, Flag } from 'lucide-react'
import Modal from '../ui/Modal'
import { extractErrorMessage } from '../../lib/api'
import { REPORT_REASONS } from '../../lib/reportLabels'
import { useCreateQuestionReport } from '../../hooks/queries'
import { toast } from '../../store/toastStore'

function ReportQuestionForm({ onClose, questionId, questionTitle, attemptId = null, onSubmitted }) {
  const [reason, setReason] = useState('WRONG_ANSWER')
  const [comment, setComment] = useState('')
  const [errorMsg, setErrorMsg] = useState(null)
  const createReport = useCreateQuestionReport()

  async function handleSubmit(e) {
    e.preventDefault()
    if (!questionId || createReport.isPending) return
    setErrorMsg(null)

    try {
      await createReport.mutateAsync({
        questionId,
        payload: {
          reason,
          comment: comment.trim() || null,
          attemptId: attemptId || null,
        },
      })
      toast.success('Η αναφορά στάλθηκε. Ευχαριστούμε!')
      onSubmitted?.()
      onClose?.()
    } catch (err) {
      const msg = extractErrorMessage(err, 'Αδυναμία αποστολής αναφοράς.')
      setErrorMsg(msg)
      toast.error(msg)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-5">
      {questionTitle && (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
            Ερώτηση #{questionId}
          </p>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200 line-clamp-2 break-words">
            {questionTitle}
          </p>
        </div>
      )}

      <fieldset className="space-y-2">
        <legend className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
          Τι πρόβλημα εντόπισες;
        </legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {REPORT_REASONS.map((item) => {
            const active = reason === item.value
            return (
              <label
                key={item.value}
                className={`flex items-start gap-2.5 p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  active
                    ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/40 ring-2 ring-brand-500/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={item.value}
                  checked={active}
                  onChange={() => setReason(item.value)}
                  className="mt-1 accent-brand-600 cursor-pointer"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.label}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                    {item.description}
                  </span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor="report-comment"
            className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            Σχόλιο / λεπτομέρειες (προαιρετικό)
          </label>
          <span className="text-[11px] text-slate-400 tabular-nums">{comment.length}/1000</span>
        </div>
        <textarea
          id="report-comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={1000}
          rows={3}
          placeholder="Π.χ. ποια απάντηση θεωρείς σωστή ή τι λάθος υπάρχει στη διατύπωση..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500 resize-y"
        />
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <footer className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
        <button
          type="button"
          onClick={onClose}
          disabled={createReport.isPending}
          className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          Ακύρωση
        </button>
        <button
          type="submit"
          disabled={createReport.isPending}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
        >
          {createReport.isPending ? (
            <span>Αποστολή…</span>
          ) : (
            <>
              <Flag className="w-4 h-4" />
              <span>Υποβολή αναφοράς</span>
            </>
          )}
        </button>
      </footer>
    </form>
  )
}

function ReportQuestionModal({ open, onClose, questionId, questionTitle, attemptId = null, onSubmitted }) {
  return (
    <Modal open={open} onClose={onClose} title="Αναφορά προβλήματος ερώτησης" size="md">
      {open && (
        <ReportQuestionForm
          key={`${questionId}-${attemptId ?? ''}`}
          onClose={onClose}
          questionId={questionId}
          questionTitle={questionTitle}
          attemptId={attemptId}
          onSubmitted={onSubmitted}
        />
      )}
    </Modal>
  )
}

export default ReportQuestionModal
