// Quizzes history page with filter modal + sort dropdown matching Courses/Admin patterns. Route: /quizzes
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import { useCourses, useMe, useMyAttempts } from '../hooks/queries'
import Modal from '../components/ui/Modal'
import Skeleton from '../components/ui/Skeleton'
import ErrorState from '../components/ui/ErrorState'
import Pagination from '../components/ui/Pagination'
import t from '../content/quizzes.json'

const PAGE_SIZE = 20
const OPTION_CLASS = 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
const SELECT_CLASS =
  'w-full appearance-none pl-3.5 pr-9 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 font-medium hover:border-brand-400 dark:hover:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer transition-colors'

const EMPTY_FILTERS = {
  courseId: '',
  examType: '',
  mode: '',      // '' | 'set' | 'custom'
  period: 'all', // 'all' | 'today' | '7d' | '30d' | 'range'
  fromDate: '',
  toDate: '',
}

function countActiveFilters(f) {
  let n = 0
  if (f.courseId) n += 1
  if (f.examType) n += 1
  if (f.mode) n += 1
  if (f.period !== 'all' && (f.period !== 'range' || f.fromDate || f.toDate)) n += 1
  return n
}

function formatDuration(startedAt, finishedAt) {
  if (!startedAt || !finishedAt) return '—'
  const s = Math.max(0, Math.floor((new Date(finishedAt).getTime() - new Date(startedAt).getTime()) / 1000))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${String(rem).padStart(2, '0')}`
}

function formatDate(iso) {
  if (!iso) return ''
  return new Intl.DateTimeFormat('el-GR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

function computeDateRange(period, fromDate, toDate) {
  if (period === 'all') return { from: undefined, to: undefined }
  const now = new Date()
  if (period === 'today') {
    return { from: new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString(), to: undefined }
  }
  if (period === '7d') {
    return { from: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).toISOString(), to: undefined }
  }
  if (period === '30d') {
    return { from: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).toISOString(), to: undefined }
  }
  return {
    from: fromDate ? new Date(`${fromDate}T00:00:00`).toISOString() : undefined,
    to: toDate ? new Date(`${toDate}T23:59:59.999`).toISOString() : undefined,
  }
}

function Quizzes() {
  const { user, isLoading: authLoading } = useMe()
  const { data: courses = [] } = useCourses()

  const [page, setPage] = useState(1) // 1-indexed for Pagination
  const [sortDir, setSortDir] = useState('desc')
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [draft, setDraft] = useState(EMPTY_FILTERS)
  const [filterOpen, setFilterOpen] = useState(false)

  const activeFilterCount = countActiveFilters(filters)
  const draftFilterCount = countActiveFilters(draft)

  const queryParams = useMemo(() => {
    const { from, to } = computeDateRange(filters.period, filters.fromDate, filters.toDate)
    const params = {
      page: page - 1,
      size: PAGE_SIZE,
      sort: `finishedAt,${sortDir}`,
    }
    if (filters.courseId) params.courseId = Number(filters.courseId)
    if (filters.examType) params.examType = filters.examType
    if (filters.mode === 'custom') params.custom = true
    if (filters.mode === 'set') params.custom = false
    if (from) params.from = from
    if (to) params.to = to
    return params
  }, [page, filters, sortDir])

  const {
    attempts,
    totalPages,
    totalElements,
    isPending,
    error,
    refetch,
  } = useMyAttempts(queryParams)

  const sortedCourses = useMemo(
    () => [...courses].sort((a, b) => a.name.localeCompare(b.name, 'el')),
    [courses]
  )

  function openFilters() {
    setDraft(filters)
    setFilterOpen(true)
  }

  function applyFilters() {
    setFilters(draft)
    setPage(1)
    setFilterOpen(false)
  }

  function clearAllFilters() {
    setFilters(EMPTY_FILTERS)
    setDraft(EMPTY_FILTERS)
    setPage(1)
  }

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto py-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-12">
        <div className="relative overflow-hidden bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 shadow-2xl rounded-3xl p-8 sm:p-10 text-center animate-fade-up">
          <div className="w-16 h-16 rounded-2xl bg-brand-50 dark:bg-brand-950/50 border border-brand-200 dark:border-brand-800 text-brand-500 flex items-center justify-center mx-auto mb-5 shadow-sm">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">Απαιτείται Σύνδεση</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">Συνδέσου στο λογαριασμό σου για να δεις τα κουίζ σου.</p>
          <Link to="/login" className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-md transition-all">
            Σύνδεση
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto py-8 space-y-6 animate-fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
            <span className="text-brand-500">📝</span>
            {t.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {t.subtitle}
          </p>
        </div>
        {totalElements > 0 && (
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {totalElements} {totalElements === 1 ? 'αποτέλεσμα' : 'αποτελέσματα'}
          </span>
        )}
      </div>

      {/* Compact toolbar matching Courses.jsx */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={openFilters}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-300 font-medium hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-brand-300 transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Φίλτρα</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-brand-600 text-white text-xs font-semibold">
              {activeFilterCount}
            </span>
          )}
        </button>

        <div className="relative">
          <select
            aria-label="Ταξινόμηση"
            value={sortDir}
            onChange={(e) => { setSortDir(e.target.value); setPage(1) }}
            className={SELECT_CLASS}
          >
            <option value="desc" className={OPTION_CLASS}>Νεότερα πρώτα</option>
            <option value="asc" className={OPTION_CLASS}>Παλαιότερα πρώτα</option>
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400">
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-auto text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
          >
            Καθαρισμός φίλτρων
          </button>
        )}
      </div>

      {isPending && !error && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      )}

      {error && !isPending && <ErrorState message={error} onRetry={refetch} />}

      {!isPending && !error && attempts.length === 0 && (
        activeFilterCount > 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
            <p className="text-slate-700 dark:text-slate-300 font-medium">
              Δεν βρέθηκαν κουίζ με αυτά τα φίλτρα.
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Καθαρισμός φίλτρων
            </button>
          </div>
        ) : (
          <div className="relative overflow-hidden bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 shadow-xl rounded-3xl p-10 text-center">
            <div className="w-20 h-20 rounded-2xl bg-brand-50 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-900/60 text-brand-500 flex items-center justify-center mx-auto mb-5 shadow-sm">
              <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
              {t.emptyTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md mx-auto mb-8">
              {t.emptyMessage}
            </p>
            <Link
              to="/courses"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white font-semibold text-sm shadow-lg shadow-brand-600/25 transition-all transform hover:-translate-y-0.5"
            >
              <span>{t.startQuizButton}</span>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>
          </div>
        )
      )}

      {!isPending && !error && attempts.length > 0 && (
        <>
          <div className="space-y-3">
            {attempts.map((a) => {
              const percent = a.questionCount > 0 ? Math.round((a.correctCount / a.questionCount) * 100) : 0
              const scoreTone =
                percent >= 80
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : percent >= 50
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'

              return (
                <Link
                  key={a.attemptId}
                  to={`/quizzes/${a.attemptId}`}
                  className="block rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-400 dark:hover:border-brand-600 shadow-sm p-4 sm:p-5 transition-all"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {a.courseName}
                        </h2>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                            a.examType === 'MIDTERM'
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {a.examType === 'MIDTERM' ? 'Πρόοδος' : 'Τελική'}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300">
                          {a.setNum != null ? `Σετ ${a.setNum}` : 'Προσομοίωση'}
                        </span>
                        {a.late && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
                            Εκπρόθεσμο
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-3 flex-wrap">
                        <span>{formatDate(a.finishedAt)}</span>
                        <span>⏱ {formatDuration(a.startedAt, a.finishedAt)}</span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className={`text-xl font-bold tabular-nums leading-none ${scoreTone}`}>
                        {a.correctCount}/{a.questionCount}
                      </p>
                      <p className={`text-xs font-semibold tabular-nums mt-1 ${scoreTone}`}>
                        {percent}%
                      </p>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            onChange={(p) => {
              setPage(p)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            prevLabel="← Προηγούμενη"
            nextLabel="Επόμενη →"
            pageTemplate="Σελίδα {current} / {total}"
          />
        </>
      )}

      {/* Filter Modal (reuses ui/Modal + app-wide styled select pattern) */}
      <Modal open={filterOpen} onClose={() => setFilterOpen(false)} title="Φίλτρα" size="md">
        <div className="px-6 py-5 space-y-5">
          <section>
            <label htmlFor="quiz-filter-course" className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Μάθημα
            </label>
            <div className="relative">
              <select
                id="quiz-filter-course"
                value={draft.courseId}
                onChange={(e) => setDraft((prev) => ({ ...prev, courseId: e.target.value }))}
                className={SELECT_CLASS}
              >
                <option value="" className={OPTION_CLASS}>Όλα τα μαθήματα</option>
                {sortedCourses.map((c) => (
                  <option key={c.id} value={c.id} className={OPTION_CLASS}>
                    {c.name}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400">
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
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
                <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>Από</span>
                  <input
                    type="date"
                    value={draft.fromDate}
                    onChange={(e) => setDraft((prev) => ({ ...prev, fromDate: e.target.value }))}
                    className="px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>Έως</span>
                  <input
                    type="date"
                    value={draft.toDate}
                    onChange={(e) => setDraft((prev) => ({ ...prev, toDate: e.target.value }))}
                    className="px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>
              </div>
            )}
          </section>
        </div>

        <footer className="flex items-center justify-between gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 rounded-b-xl">
          <button
            type="button"
            onClick={() => setDraft(EMPTY_FILTERS)}
            disabled={draftFilterCount === 0}
            className="text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Επαναφορά
          </button>
          <button
            type="button"
            onClick={applyFilters}
            className="px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium shadow-sm transition-colors cursor-pointer"
          >
            Εφαρμογή
          </button>
        </footer>
      </Modal>
    </div>
  )
}

export default Quizzes
