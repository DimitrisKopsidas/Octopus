// Filter modal for /control-panel/reports (status, mineOnly, course, reason).
import { ChevronDown } from 'lucide-react'
import Modal from '../ui/Modal'
import CourseSearchCombobox from '../leaderboard/CourseSearchCombobox'
import { REPORT_REASONS } from '../../lib/reportLabels'

const OPTION_CLASS = 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
const SELECT_CLASS =
  'w-full appearance-none pl-3.5 pr-9 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 font-medium hover:border-brand-400 dark:hover:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer transition-colors'

function withCount(label, count) {
  return count != null ? `${label} (${count})` : label
}

function ReportsFilterModal({
  open,
  onClose,
  courses,
  counts,
  draft,
  setDraft,
  draftFilterCount,
  onReset,
  onApply,
}) {
  return (
    <Modal open={open} onClose={onClose} title="Φίλτρα" size="md">
      <div className="px-6 py-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <section>
            <label
              htmlFor="report-filter-status"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2"
            >
              Κατάσταση
            </label>
            <div className="relative">
              <select
                id="report-filter-status"
                value={draft.status}
                onChange={(e) => {
                  const nextStatus = e.target.value
                  setDraft((prev) => ({
                    ...prev,
                    status: nextStatus,
                    mineOnly: nextStatus === 'IN_PROGRESS' ? prev.mineOnly : false,
                  }))
                }}
                className={SELECT_CLASS}
              >
                <option value="OPEN" className={OPTION_CLASS}>
                  {withCount('Ανοιχτές', counts?.openCount)}
                </option>
                <option value="IN_PROGRESS" className={OPTION_CLASS}>
                  {withCount('Σε εξέλιξη', counts?.inProgressCount)}
                </option>
                <option value="RESOLVED" className={OPTION_CLASS}>
                  {withCount('Επιλυμένες', counts?.resolvedCount)}
                </option>
                <option value="DISMISSED" className={OPTION_CLASS}>
                  {withCount('Απορριφθείσες', counts?.dismissedCount)}
                </option>
                <option value="ALL" className={OPTION_CLASS}>
                  Όλες
                </option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400">
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </section>

          <section>
            <label
              htmlFor="report-filter-reason"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2"
            >
              Λόγος αναφοράς
            </label>
            <div className="relative">
              <select
                id="report-filter-reason"
                value={draft.reason}
                onChange={(e) => setDraft((prev) => ({ ...prev, reason: e.target.value }))}
                className={SELECT_CLASS}
              >
                <option value="" className={OPTION_CLASS}>Όλοι οι λόγοι</option>
                {REPORT_REASONS.map((r) => (
                  <option key={r.value} value={r.value} className={OPTION_CLASS}>
                    {r.label}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400">
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </section>
        </div>

        <section>
          <span className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Μάθημα
          </span>
          <CourseSearchCombobox
            courses={courses}
            selectedCourseId={draft.courseId}
            onSelectCourse={(id) => setDraft((prev) => ({ ...prev, courseId: id }))}
            allowClear
            placeholder="Όλα τα μαθήματα"
          />
        </section>

        <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-4 py-3 cursor-pointer">
          <div className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={draft.mineOnly}
              onChange={(e) => {
                const checked = e.target.checked
                setDraft((prev) => ({
                  ...prev,
                  mineOnly: checked,
                  status: checked ? 'IN_PROGRESS' : prev.status,
                }))
              }}
              className="accent-brand-600 w-4 h-4 cursor-pointer"
            />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Μόνο οι δικές μου αναλήψεις
            </span>
          </div>
          {counts && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold tabular-nums bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
              {counts.myClaimedCount}
            </span>
          )}
        </label>
      </div>

      <footer className="flex items-center justify-between gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 rounded-b-xl">
        <button
          type="button"
          onClick={onReset}
          disabled={draftFilterCount === 0}
          className="text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          Επαναφορά
        </button>
        <button
          type="button"
          onClick={onApply}
          className="px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium shadow-sm transition-colors cursor-pointer"
        >
          Εφαρμογή
        </button>
      </footer>
    </Modal>
  )
}

export default ReportsFilterModal
