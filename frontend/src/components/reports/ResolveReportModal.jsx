// Modal for Helpers/Admins to resolve or dismiss a report (optionally closing sibling active reports).
import { useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import Modal from '../ui/Modal'

function ResolveReportForm({ onClose, report, targetStatus, onConfirm, submitting }) {
  const [resolutionNote, setResolutionNote] = useState('')
  const [resolveAllForQuestion, setResolveAllForQuestion] = useState(
    () => report.otherOpenCount > 0 && targetStatus === 'RESOLVED'
  )

  const isResolve = targetStatus === 'RESOLVED'

  function handleSubmit(e) {
    e.preventDefault()
    if (submitting) return
    onConfirm?.({
      reportId: report.id,
      status: targetStatus,
      resolutionNote: resolutionNote.trim() || null,
      resolveAllForQuestion,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-5">
      <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-4 py-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
          Ερώτηση #{report.question?.id} · {report.courseName}
        </p>
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200 line-clamp-2 break-words">
          {report.question?.title}
        </p>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor="resolution-note"
            className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            Σημείωση / Τι έγινε (προαιρετικό)
          </label>
          <span className="text-[11px] text-slate-400 tabular-nums">{resolutionNote.length}/1000</span>
        </div>
        <textarea
          id="resolution-note"
          value={resolutionNote}
          onChange={(e) => setResolutionNote(e.target.value)}
          maxLength={1000}
          rows={3}
          placeholder={
            isResolve
              ? 'Π.χ. Διορθώθηκε η σωστή επιλογή / τυπογραφικό λάθος.'
              : 'Π.χ. Η διατύπωση και η απάντηση επαληθεύτηκαν και είναι σωστές.'
          }
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500 resize-y"
        />
      </div>

      {report.otherOpenCount > 0 && (
        <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-4 py-3 cursor-pointer">
          <input
            type="checkbox"
            checked={resolveAllForQuestion}
            onChange={(e) => setResolveAllForQuestion(e.target.checked)}
            className="mt-0.5 accent-brand-600 cursor-pointer"
          />
          <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            Να κλείσουν ταυτόχρονα και οι υπόλοιπες{' '}
            <strong className="font-bold text-slate-900 dark:text-slate-100">{report.otherOpenCount}</strong>{' '}
            ενεργές αναφορές για την ίδια ερώτηση με το ίδιο αποτέλεσμα.
          </span>
        </label>
      )}

      <footer className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          Ακύρωση
        </button>
        <button
          type="submit"
          disabled={submitting}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-colors disabled:opacity-50 cursor-pointer ${
            isResolve
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-slate-700 hover:bg-slate-800 dark:bg-slate-600 dark:hover:bg-slate-500'
          }`}
        >
          {isResolve ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
          <span>{submitting ? 'Αποθήκευση…' : isResolve ? 'Επιβεβαίωση επίλυσης' : 'Επιβεβαίωση απόρριψης'}</span>
        </button>
      </footer>
    </form>
  )
}

function ResolveReportModal({
  open,
  onClose,
  report,
  targetStatus = 'RESOLVED',
  onConfirm,
  submitting = false,
}) {
  const title = targetStatus === 'RESOLVED' ? 'Επίλυση αναφοράς' : 'Απόρριψη αναφοράς'

  return (
    <Modal open={open && report != null} onClose={onClose} title={title} size="md">
      {open && report && (
        <ResolveReportForm
          key={`${report.id}-${targetStatus}`}
          onClose={onClose}
          report={report}
          targetStatus={targetStatus}
          onConfirm={onConfirm}
          submitting={submitting}
        />
      )}
    </Modal>
  )
}

export default ResolveReportModal
