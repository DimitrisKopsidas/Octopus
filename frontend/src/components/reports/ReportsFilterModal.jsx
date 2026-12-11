// Filter modal for /control-panel/reports (course, reason). Follows the repo Modal + draft/apply/reset pattern.
import { ChevronDown } from 'lucide-react'
import Modal from '../ui/Modal'
import CourseSearchCombobox from '../leaderboard/CourseSearchCombobox'
import { REPORT_REASONS } from '../../lib/reportLabels'

const OPTION_CLASS = 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
const SELECT_CLASS =
  'w-full appearance-none pl-3.5 pr-9 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 font-medium hover:border-brand-400 dark:hover:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer transition-colors'

function ReportsFilterModal({
  open,
  onClose,
  courses,
  draft,
  setDraft,
  draftFilterCount,
  onReset,
  onApply,
}) {
  return (
    <Modal open={open} onClose={onClose} title="Φίλτρα" size="md">
      <div className="px-6 py-5 space-y-5">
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
