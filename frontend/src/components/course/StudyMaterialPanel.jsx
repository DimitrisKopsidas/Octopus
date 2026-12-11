// Paginated study list: every course question with its correct answer(s) shown. Used by CourseStart (step 1).
import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { useCourseQuestions } from '../../hooks/queries'
import StudyQuestionCard from '../question/StudyQuestionCard'
import Pagination from '../ui/Pagination'
import ErrorState from '../ui/ErrorState'
import t from '../../content/courseStart.json'

function StudyMaterialPanel({ courseId, setSize }) {
  const PER_PAGE = setSize || 10
  const { questions, isPending, error, refetch } = useCourseQuestions(courseId, t.study.error)
  const [page, setPage] = useState(1) // 1-indexed
  const [examFilter, setExamFilter] = useState('ALL') // 'ALL' | 'EXAM' | 'MIDTERM'
  const topRef = useRef(null)

  const hasMidterm = useMemo(
    () => questions.some((q) => q.examType === 'MIDTERM'),
    [questions]
  )

  const activeExamFilter = hasMidterm ? examFilter : 'ALL'

  const filteredQuestions = useMemo(() => {
    if (activeExamFilter === 'ALL') return questions
    return questions.filter((q) => (q.examType || 'EXAM') === activeExamFilter)
  }, [questions, activeExamFilter])

  const total = filteredQuestions.length
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * PER_PAGE

  const pageQuestions = useMemo(
    () => filteredQuestions.slice(start, start + PER_PAGE),
    [filteredQuestions, start, PER_PAGE]
  )

  const goToPage = useCallback((p) => {
    setPage(p)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  // Keyboard: ← / → switch pages.
  useEffect(() => {
    if (total === 0) return
    function onKey(e) {
      if (document.querySelector('[role="dialog"]')) return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowRight' && safePage < totalPages) goToPage(safePage + 1)
      else if (e.key === 'ArrowLeft' && safePage > 1) goToPage(safePage - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [total, safePage, totalPages, goToPage])

  if (error) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-6">
        <ErrorState message={error} onRetry={refetch} />
      </div>
    )
  }

  if (isPending) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-12 text-center">
        <p className="text-sm text-slate-500 dark:text-slate-400 animate-pulse">{t.study.loading}</p>
      </div>
    )
  }

  if (questions.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
        <p className="text-slate-600 dark:text-slate-400">{t.study.empty}</p>
      </div>
    )
  }

  return (
    <div ref={topRef} className="scroll-mt-20">
      <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-baseline gap-3">
          <h2 className="font-semibold text-slate-900 dark:text-slate-200">{t.study.title}</h2>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {t.study.countTemplate.replace('{total}', total)}
          </span>
        </div>

        {hasMidterm && (
          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 text-xs font-medium">
            {[
              { id: 'ALL', label: 'Όλες' },
              { id: 'EXAM', label: 'Τελική' },
              { id: 'MIDTERM', label: 'Πρόοδος' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => { setExamFilter(f.id); setPage(1) }}
                className={`px-3 py-1 rounded-md transition-colors ${
                  activeExamFilter === f.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {total === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
          <p className="text-slate-600 dark:text-slate-400">{t.study.empty}</p>
        </div>
      ) : (
        <>
          <ul className="space-y-4">
            {pageQuestions.map((q, i) => (
              <StudyQuestionCard key={q.id} number={start + i + 1} question={q} />
            ))}
          </ul>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            onChange={goToPage}
            prevLabel={t.study.prev}
            nextLabel={t.study.next}
            pageTemplate={t.study.pageTemplate}
          />
        </>
      )}
    </div>
  )
}

export default StudyMaterialPanel
