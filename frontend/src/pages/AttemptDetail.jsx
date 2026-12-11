// Historical attempt review page. Route: /quizzes/:attemptId
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { attemptsApi, extractErrorMessage } from '../lib/api'
import { useCourseQuizzes, useMe, useMyAttempt } from '../hooks/queries'
import { examTypeMeta, attemptModeBadge } from '../lib/attemptLabels'
import { useTestStore } from '../store/testStore'
import { toast } from '../store/toastStore'
import BackButton from '../components/ui/BackButton'
import StatCard from '../components/ui/StatCard'
import Skeleton from '../components/ui/Skeleton'
import ErrorState from '../components/ui/ErrorState'
import ReviewCard from '../components/question/ReviewCard'
import t from '../content/results.json'

function formatDuration(startedAt, finishedAt) {
  if (!startedAt || !finishedAt) return '—'
  const s = Math.max(0, Math.floor((new Date(finishedAt).getTime() - new Date(startedAt).getTime()) / 1000))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${String(rem).padStart(2, '0')}`
}

function AttemptDetail() {
  const { attemptId } = useParams()
  const navigate = useNavigate()
  const { user, isLoading: authLoading } = useMe()
  const startSession = useTestStore((s) => s.startSession)

  const { attemptDetail, notFound, isPending, error, refetch } = useMyAttempt(attemptId)
  const courseId = attemptDetail?.attempt?.courseId
  const { quizzes: courseQuizzes } = useCourseQuizzes(courseId)

  const [filter, setFilter] = useState('all') // 'all' | 'correct' | 'wrong' | 'unanswered'
  const [restarting, setRestarting] = useState(false)

  const questions = useMemo(() => attemptDetail?.questions ?? [], [attemptDetail])
  const filteredQuestions = useMemo(() => {
    if (filter === 'all') return questions
    return questions.filter((q) => {
      const answered = (q.answers || []).some((a) => a.selected)
      if (filter === 'correct') return Boolean(q.correct)
      if (filter === 'unanswered') return !answered
      return answered && !q.correct
    })
  }, [questions, filter])

  if (authLoading || (user && isPending && !error && !notFound)) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-40" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
        <Skeleton className="h-48 rounded-xl" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center">
        <p className="text-slate-600 dark:text-slate-400 mb-4">Συνδέσου για να δεις την ανασκόπηση του κουίζ.</p>
        <Link to="/login" className="inline-flex px-5 py-2.5 rounded-lg bg-brand-600 text-white font-semibold text-sm">
          Σύνδεση
        </Link>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center space-y-4">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Η προσπάθεια δεν βρέθηκε</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Μπορεί να μην υπάρχει ή να ανήκει σε άλλον λογαριασμό.
        </p>
        <Link to="/quizzes" className="inline-flex px-5 py-2.5 rounded-lg bg-brand-600 text-white font-semibold text-sm">
          Επιστροφή στα Κουίζ μου
        </Link>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <BackButton to="/quizzes" label="Πίσω στα Κουίζ μου" />
        <ErrorState message={error} onRetry={refetch} />
      </div>
    )
  }

  if (!attemptDetail?.attempt) return null

  const { attempt } = attemptDetail
  const percent = attempt.questionCount > 0 ? Math.round((attempt.correctCount / attempt.questionCount) * 100) : 0
  const scoreTone =
    percent >= 80
      ? 'text-emerald-600 dark:text-emerald-400'
      : percent >= 50
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-rose-600 dark:text-rose-400'

  async function handleRedoQuiz() {
    if (!attempt.quizId || restarting) return
    setRestarting(true)
    try {
      const started = await attemptsApi.startQuiz(attempt.quizId, {})
      const sameType = courseQuizzes.filter((q) => q.examType === started.examType && q.questionCount > 0)
      const idx = sameType.findIndex((q) => q.id === attempt.quizId)
      const nextQuizId = idx >= 0 && idx + 1 < sameType.length ? sameType[idx + 1].id : null
      startSession({
        attemptId: started.attemptId,
        quizId: attempt.quizId,
        courseId: started.courseId,
        courseName: attempt.courseName,
        examType: started.examType,
        setNum: started.setNum,
        nextQuizId,
        count: started.questions.length,
        durationSeconds: null,
        expiresAt: started.expiresAt,
        questions: started.questions,
      })
      navigate(`/test/${attempt.courseId}`)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Σφάλμα επανεκκίνησης'))
      setRestarting(false)
    }
  }

  async function handleRedoCustom() {
    if (attempt.setNum != null || restarting) return
    setRestarting(true)
    try {
      let timerMinutes = null
      if (attempt.startedAt && attempt.expiresAt) {
        const mins = Math.round((new Date(attempt.expiresAt) - new Date(attempt.startedAt)) / 60000)
        if (mins >= 1) timerMinutes = Math.min(600, mins)
      }
      const started = attempt.mistakes
        ? await attemptsApi.startMistakes(attempt.courseId, {
            examType: attempt.examType,
            timerMinutes,
          })
        : await attemptsApi.startCustom(attempt.courseId, {
            examType: attempt.examType,
            count: Math.max(1, attempt.questionCount),
            timerMinutes,
          })
      startSession({
        attemptId: started.attemptId,
        quizId: null,
        courseId: started.courseId,
        courseName: attempt.courseName,
        examType: started.examType,
        setNum: null,
        isMistakes: Boolean(started.mistakes),
        nextQuizId: null,
        count: started.questions.length,
        durationSeconds: timerMinutes ? timerMinutes * 60 : null,
        expiresAt: started.expiresAt,
        questions: started.questions,
      })
      navigate(`/test/${attempt.courseId}`)
    } catch (err) {
      if (attempt.mistakes && err?.response?.status === 409) {
        toast.info('Δεν απομένουν λάθη σε αυτή την κατηγορία!')
      } else {
        toast.error(extractErrorMessage(err, 'Σφάλμα επανεκκίνησης'))
      }
      setRestarting(false)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <BackButton to="/quizzes" label="Πίσω στα Κουίζ μου" />
      </div>

      <div className="mb-8 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold mb-1 flex items-center gap-2 flex-wrap">
            <span>{attempt.courseName}</span>
            {(() => {
              const examMeta = examTypeMeta(attempt.examType)
              const modeMeta = attemptModeBadge(attempt, t.setLabel)
              return (
                <>
                  <span className={`normal-case tracking-normal px-1.5 py-0.5 rounded ${examMeta.tone}`}>
                    {examMeta.label}
                  </span>
                  <span className={`normal-case tracking-normal px-1.5 py-0.5 rounded ${modeMeta.tone}`}>
                    {modeMeta.label}
                  </span>
                </>
              )
            })()}
            {attempt.late && (
              <span className="normal-case tracking-normal text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 rounded">
                Εκπρόθεσμη υποβολή
              </span>
            )}
          </p>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-200">{t.reviewTitle}</h1>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/courses/${attempt.courseId}/start`}
            className="px-4 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-medium text-sm hover:border-brand-400 transition-colors"
          >
            Σελίδα Μαθήματος
          </Link>
          {attempt.quizId ? (
            <button
              type="button"
              onClick={handleRedoQuiz}
              disabled={restarting}
              className="px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-medium text-sm shadow-sm transition-colors"
            >
              {restarting ? 'Φόρτωση…' : t.redoSet}
            </button>
          ) : attempt.setNum == null && (
            <button
              type="button"
              onClick={handleRedoCustom}
              disabled={restarting}
              className="px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-medium text-sm shadow-sm transition-colors"
            >
              {restarting ? 'Φόρτωση…' : attempt.mistakes ? 'Επανάληψη Λαθών' : t.tryAgain}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard label={t.stats.correct}>
          <span className={`text-3xl font-bold ${scoreTone}`}>
            {attempt.correctCount}/{attempt.questionCount}
          </span>
        </StatCard>
        <StatCard label={t.stats.percentage}>
          <span className={`text-3xl font-bold ${scoreTone}`}>{percent}%</span>
        </StatCard>
        <StatCard label={t.stats.duration}>
          <span className="text-3xl font-bold text-slate-900 dark:text-slate-200">
            {formatDuration(attempt.startedAt, attempt.finishedAt)}
          </span>
        </StatCard>
      </div>

      <div className="mb-6 flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-200">
          Ερωτήσεις ({filteredQuestions.length})
        </h2>
        <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 text-xs font-medium">
          {[
            { id: 'all', label: 'Όλες' },
            { id: 'wrong', label: 'Λάθος' },
            { id: 'unanswered', label: 'Αναπάντητες' },
            { id: 'correct', label: 'Σωστές' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                filter === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredQuestions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Δεν υπάρχουν ερωτήσεις σε αυτή την κατηγορία.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((q) => (
            <ReviewCard key={q.id} index={questions.indexOf(q) + 1} question={q} attemptId={attemptId} />
          ))}
        </div>
      )}
    </div>
  )
}

export default AttemptDetail
