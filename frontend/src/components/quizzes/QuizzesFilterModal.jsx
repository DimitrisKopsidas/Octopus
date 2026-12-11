// Filter modal for /quizzes history (course, examType, mode, date period/range). Used by Quizzes.
import { ChevronDown } from 'lucide-react'
import Modal from '../ui/Modal'
import DatePicker from '../ui/DatePicker'
import CourseSearchCombobox from '../leaderboard/CourseSearchCombobox'

const OPTION_CLASS = 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
const SELECT_CLASS =
  'w-full appearance-none pl-3.5 pr-9 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 font-medium hover:border-brand-400 dark:hover:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer transition-colors'

function QuizzesFilterModal({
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <section>
            <label htmlFor="quiz-filter-exam" className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Κατηγορία εξέτασης
            </label>
            <div className="relative">
              <select
                id="quiz-filter-exam"
                value={draft.examType}
                onChange={(e) => setDraft((prev) => ({ ...prev, examType: e.target.value }))}
                className={SELECT_CLASS}
              >
                <option value="" className={OPTION_CLASS}>Όλες</option>
                <option value="EXAM" className={OPTION_CLASS}>Τελική Εξέταση</option>
                <option value="MIDTERM" className={OPTION_CLASS}>Πρόοδος</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400">
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </section>

          <section>
            <label htmlFor="quiz-filter-mode" className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Τύπος κουίζ
            </label>
            <div className="relative">
              <select
                id="quiz-filter-mode"
                value={draft.mode}
                onChange={(e) => setDraft((prev) => ({ ...prev, mode: e.target.value }))}
                className={SELECT_CLASS}
              >
                <option value="" className={OPTION_CLASS}>Όλοι</option>
                <option value="set" className={OPTION_CLASS}>Σετ Κουίζ</option>
                <option value="custom" className={OPTION_CLASS}>Προσομοίωση</option>
                <option value="mistakes" className={OPTION_CLASS}>Quiz Λαθών</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400">
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </section>
        </div>

        <section>
          <label htmlFor="quiz-filter-period" className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Χρονική περίοδος
          </label>
          <div className="relative">
            <select
              id="quiz-filter-period"
              value={draft.period}
              onChange={(e) => setDraft((prev) => ({ ...prev, period: e.target.value }))}
              className={SELECT_CLASS}
            >
              <option value="all" className={OPTION_CLASS}>Όλος ο χρόνος</option>
              <option value="today" className={OPTION_CLASS}>Σήμερα</option>
              <option value="7d" className={OPTION_CLASS}>Τελευταίες 7 μέρες</option>
              <option value="30d" className={OPTION_CLASS}>Τελευταίες 30 μέρες</option>
              <option value="range" className={OPTION_CLASS}>Προσαρμοσμένο εύρος</option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>

          {draft.period === 'range' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
              <DatePicker
                label="Από"
                value={draft.fromDate}
                maxDate={draft.toDate || undefined}
                onChange={(val) => setDraft((prev) => ({ ...prev, fromDate: val }))}
              />
              <DatePicker
                label="Έως"
                value={draft.toDate}
                minDate={draft.fromDate || undefined}
                onChange={(val) => setDraft((prev) => ({ ...prev, toDate: val }))}
              />
            </div>
          )}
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

export default QuizzesFilterModal
