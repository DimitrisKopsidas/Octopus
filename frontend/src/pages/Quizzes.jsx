// Quizzes history page with course, examType, mode, date range, and sort filters. Route: /quizzes
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCourses, useMe, useMyAttempts } from '../hooks/queries'
import Skeleton from '../components/ui/Skeleton'
import ErrorState from '../components/ui/ErrorState'
import Pagination from '../components/ui/Pagination'
import t from '../content/quizzes.json'

const PAGE_SIZE = 20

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
  const [courseId, setCourseId] = useState('')
  const [examType, setExamType] = useState('')
  const [mode, setMode] = useState('') // '' | 'set' | 'custom'
  const [period, setPeriod] = useState('all') // 'all' | 'today' | '7d' | '30d' | 'range'
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [sortDir, setSortDir] = useState('desc')

  const hasActiveFilters =
    Boolean(courseId) ||
    Boolean(examType) ||
    Boolean(mode) ||
    period !== 'all' ||
    sortDir !== 'desc'

  const queryParams = useMemo(() => {
    const { from, to } = computeDateRange(period, fromDate, toDate)
    const params = {
      page: page - 1,
      size: PAGE_SIZE,
      sort: `finishedAt,${sortDir}`,
    }
    if (courseId) params.courseId = Number(courseId)
    if (examType) params.examType = examType
    if (mode === 'custom') params.custom = true
    if (mode === 'set') params.custom = false
    if (from) params.from = from
    if (to) params.to = to
    return params
  }, [page, courseId, examType, mode, period, fromDate, toDate, sortDir])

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

  function clearFilters() {
    setCourseId('')
    setExamType('')
    setMode('')
    setPeriod('all')
    setFromDate('')
    setToDate('')
    setSortDir('desc')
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

  const inputClass =
    'px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500'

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

      {/* Filters */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            aria-label="Φίλτρο μαθήματος"
            value={courseId}
            onChange={(e) => { setCourseId(e.target.value); setPage(1) }}
            className={inputClass}
          >
            <option value="">Όλα τα μαθήματα</option>
            {sortedCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Φίλτρο κατηγορίας εξέτασης"
            value={examType}
            onChange={(e) => { setExamType(e.target.value); setPage(1) }}
            className={inputClass}
          >
            <option value="">Όλες οι κατηγορίες</option>
            <option value="EXAM">Τελική Εξέταση</option>
            <option value="MIDTERM">Πρόοδος</option>
          </select>

          <select
            aria-label="Φίλτρο τύπου κουίζ"
            value={mode}
            onChange={(e) => { setMode(e.target.value); setPage(1) }}
            className={inputClass}
          >
            <option value="">Όλοι οι τύποι</option>
            <option value="set">Σετ Κουίζ</option>
            <option value="custom">Προσομοίωση</option>
          </select>

          <select
            aria-label="Ταξινόμηση"
            value={sortDir}
            onChange={(e) => { setSortDir(e.target.value); setPage(1) }}
            className={inputClass}
          >
            <option value="desc">Νεότερα πρώτα</option>
            <option value="asc">Παλαιότερα πρώτα</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'all', label: 'Όλος ο χρόνος' },
              { id: 'today', label: 'Σήμερα' },
              { id: '7d', label: '7 μέρες' },
              { id: '30d', label: '30 μέρες' },
              { id: 'range', label: 'Εύρος ημερομηνιών' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { setPeriod(p.id); setPage(1) }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  period === p.id
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
            >
              Καθαρισμός φίλτρων
            </button>
          )}
        </div>

        {period === 'range' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex flex-col gap-1 text-xs text-slate-500 dark:text-slate-400">
              <span>Από</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => { setFromDate(e.target.value); setPage(1) }}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-500 dark:text-slate-400">
              <span>Έως</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => { setToDate(e.target.value); setPage(1) }}
                className={inputClass}
              />
            </label>
          </div>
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
        hasActiveFilters ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
            <p className="text-slate-700 dark:text-slate-300 font-medium">
              Δεν βρέθηκαν κουίζ με αυτά τα φίλτρα.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium transition-colors"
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
    </div>
  )
}

export default Quizzes
