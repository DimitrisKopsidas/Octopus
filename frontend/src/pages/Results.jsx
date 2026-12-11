// Test results page: renders server-graded AttemptDetailDto from v2 submit. Route: /test/:courseId/results
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTestStore } from '../store/testStore'
import { attemptsApi, extractErrorMessage } from '../lib/api'
import { useCourseQuizzes, useMe, useMistakesCount } from '../hooks/queries'
import { examTypeMeta, mistakesCountForExamType } from '../lib/attemptLabels'
import { toast } from '../store/toastStore'
import BackButton from '../components/ui/BackButton'
import StatCard from '../components/ui/StatCard'
import ReviewCard from '../components/question/ReviewCard'
import t from '../content/results.json'

function formatDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${String(rem).padStart(2, '0')}`
}

function Results() {
  const { courseId } = useParams()
  const navigate = useNavigate()
  const { user } = useMe()
  const { quizzes: allQuizzes } = useCourseQuizzes(courseId)

  const sessionCourseId = useTestStore((s) => s.courseId)
  const submittedResult = useTestStore((s) => s.submittedResult)
  const durationSeconds = useTestStore((s) => s.durationSeconds)
  const nextQuizId = useTestStore((s) => s.nextQuizId)
  const startSession = useTestStore((s) => s.startSession)
  const reset = useTestStore((s) => s.reset)

  const { counts: mistakesCounts, isFetching: mistakesFetching } = useMistakesCount(courseId, undefined, {
    enabled: Boolean(submittedResult?.attempt?.mistakes),
  })

  const restartingRef = useRef(false) // suppresses the redirect guard during an intentional restart
  const [setActionLoading, setSetActionLoading] = useState(false)

  const hasResults =
    sessionCourseId != null &&
    String(sessionCourseId) === String(courseId) &&
    submittedResult?.attempt != null

  useEffect(() => {
    if (!hasResults && !restartingRef.current) {
      navigate(`/courses/${courseId}/start`, { replace: true })
    }
  }, [hasResults, courseId, navigate])

  if (!hasResults) return null

  const { attempt, questions } = submittedResult
  const correctCount = attempt.correctCount ?? 0
  const total = attempt.questionCount ?? questions.length
  const durationMs =
    attempt.startedAt && attempt.finishedAt
      ? Math.max(0, new Date(attempt.finishedAt).getTime() - new Date(attempt.startedAt).getTime())
      : 0

  const percent = total > 0 ? Math.round((correctCount / total) * 100) : 0
  const scoreTone =
    percent >= 80
      ? 'text-emerald-600 dark:text-emerald-400'
      : percent >= 50
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-rose-600 dark:text-rose-400'

  const timerMinutes = durationSeconds ? Math.round(durationSeconds / 60) : null
  const isMistakes = Boolean(attempt.mistakes)
  const liveMistakesCounts = mistakesFetching ? null : mistakesCounts
  const remainingAfter = isMistakes
    ? (mistakesCountForExamType(liveMistakesCounts, attempt.examType) ?? Math.max(0, total - correctCount))
    : 0
  const otherCategoryRemaining = isMistakes && attempt.examType != null && liveMistakesCounts
    ? Math.max(0, (liveMistakesCounts.totalCount ?? 0) - remainingAfter)
    : 0
  const examMeta = attempt.examType === 'MIDTERM' || (isMistakes && attempt.examType == null)
    ? examTypeMeta(attempt.examType)
    : null

  function findNextQuizId(currentQuizId, examType) {
    const sameType = allQuizzes.filter((q) => q.examType === examType && q.questionCount > 0)
    const idx = sameType.findIndex((q) => q.id === currentQuizId)
    return idx >= 0 && idx + 1 < sameType.length ? sameType[idx + 1].id : null
  }

  function tryAgain() {
    reset()
    navigate(`/courses/${courseId}/start`)
  }

  async function redoRandom() {
    if (setActionLoading) return
    setSetActionLoading(true)
    try {
      const started = await attemptsApi.startCustom(courseId, {
        examType: attempt.examType,
        count: total,
        timerMinutes,
      })
      restartingRef.current = true
      startSession({
        attemptId: started.attemptId,
        quizId: null,
        courseId: started.courseId,
        courseName: attempt.courseName,
        examType: started.examType,
        setNum: null,
        nextQuizId: null,
        count: started.questions.length,
        durationSeconds,
        expiresAt: started.expiresAt,
        questions: started.questions,
      })
      navigate(`/test/${courseId}`)
    } catch (err) {
      restartingRef.current = false
      toast.error(extractErrorMessage(err, 'Σφάλμα έναρξης'))
      setSetActionLoading(false)
    }
  }

  async function continueMistakes() {
    if (setActionLoading) return
    setSetActionLoading(true)
    try {
      const started = await attemptsApi.startMistakes(courseId, {
        examType: attempt.examType,
        timerMinutes,
      })
      restartingRef.current = true
      startSession({
        attemptId: started.attemptId,
        quizId: null,
        courseId: started.courseId,
        courseName: attempt.courseName,
        examType: started.examType,
        setNum: null,
        isMistakes: true,
        nextQuizId: null,
        count: started.questions.length,
        durationSeconds,
        expiresAt: started.expiresAt,
        questions: started.questions,
      })
      navigate(`/test/${courseId}`)
    } catch (err) {
      if (err?.response?.status === 409) {
        toast.info(t.mistakes.allDone)
        reset()
        navigate(`/courses/${courseId}/start`)
        return
      }
      restartingRef.current = false
      toast.error(extractErrorMessage(err, t.mistakes.errorContinue))
      setSetActionLoading(false)
    }
  }

  async function startFixedQuiz(targetQuizId, errorFallback) {
    if (setActionLoading || !targetQuizId) return
    setSetActionLoading(true)
    try {
      const started = await attemptsApi.startQuiz(
        targetQuizId,
        timerMinutes ? { timerMinutes } : {}
      )
      restartingRef.current = true
      startSession({
        attemptId: started.attemptId,
        quizId: targetQuizId,
        courseId: started.courseId,
        courseName: attempt.courseName,
        examType: started.examType,
        setNum: started.setNum,
        nextQuizId: findNextQuizId(targetQuizId, started.examType),
        count: started.questions.length,
        durationSeconds,
        expiresAt: started.expiresAt,
        questions: started.questions,
      })
      navigate(`/test/${courseId}`)
    } catch (err) {
      restartingRef.current = false
      toast.error(extractErrorMessage(err, errorFallback))
      setSetActionLoading(false)
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3 flex-wrap">
        <BackButton to={`/courses/${courseId}/start`} label={t.backLabel} />
        {user && (
          <Link
            to="/quizzes"
            className="text-sm font-medium text-brand-700 dark:text-brand-400 hover:underline"
          >
            Όλα τα κουίζ μου →
          </Link>
        )}
      </div>

      <div className="mb-8">
        <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold mb-1 flex items-center gap-2 flex-wrap">
          <span>{attempt.courseName}</span>
          {examMeta && (
            <span className={`normal-case tracking-normal px-1.5 py-0.5 rounded ${examMeta.tone}`}>
              {examMeta.label}
            </span>
          )}
          {attempt.setNum != null && (
            <span className="normal-case tracking-normal text-brand-700 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/40 px-1.5 py-0.5 rounded">
              {t.setLabel.replace('{n}', attempt.setNum)}
            </span>
          )}
          {isMistakes && (
            <span className="normal-case tracking-normal text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 rounded">
              {t.mistakesLabel}
            </span>
          )}
          {attempt.late && (
            <span className="normal-case tracking-normal text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 rounded">
              Εκπρόθεσμη υποβολή
            </span>
          )}
        </p>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-200">{t.title}</h1>
      </div>

      <div className={`grid grid-cols-1 gap-4 mb-8 ${isMistakes ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'}`}>
        <StatCard label={t.stats.correct}>
          <span className={`text-3xl font-bold ${scoreTone}`}>{correctCount}/{total}</span>
        </StatCard>
        <StatCard label={t.stats.percentage}>
          <span className={`text-3xl font-bold ${scoreTone}`}>{percent}%</span>
        </StatCard>
        <StatCard label={t.stats.duration}>
          <span className="text-3xl font-bold text-slate-900 dark:text-slate-200">
            {formatDuration(durationMs)}
          </span>
        </StatCard>
        {isMistakes && (
          <StatCard label={t.mistakes.remainingLabel}>
            <span className="text-3xl font-bold text-slate-900 dark:text-slate-200 tabular-nums">
              {remainingAfter}
            </span>
            {correctCount > 0 && (
              <span className="ml-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                −{correctCount}
              </span>
            )}
          </StatCard>
        )}
      </div>

      {isMistakes && remainingAfter === 0 && (
        <div className="mb-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 p-4 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          {otherCategoryRemaining > 0
            ? t.mistakes.allDoneScope.replace('{other}', otherCategoryRemaining)
            : t.mistakes.allDone}
        </div>
      )}

      <div className="mb-6 flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-200">{t.reviewTitle}</h2>
        <div className="flex items-center gap-2 flex-wrap">
          {attempt.setNum != null ? (
            <>
              {attempt.quizId && (
                <button
                  type="button"
                  onClick={() => startFixedQuiz(attempt.quizId, 'Σφάλμα επανεκκίνησης')}
                  disabled={setActionLoading}
                  className="px-4 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-medium hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-brand-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {setActionLoading ? 'Φόρτωση…' : t.redoSet}
                </button>
              )}
              {nextQuizId && (
                <button
                  type="button"
                  onClick={() => startFixedQuiz(nextQuizId, 'Σφάλμα φόρτωσης επόμενου σετ')}
                  disabled={setActionLoading}
                  className="px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium shadow-sm transition-colors"
                >
                  {setActionLoading ? 'Φόρτωση…' : t.nextChapter}
                </button>
              )}
            </>
          ) : isMistakes ? (
            <>
              <button
                type="button"
                onClick={tryAgain}
                disabled={setActionLoading}
                className="px-4 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-medium hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-brand-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {t.mistakes.backToCourse}
              </button>
              {remainingAfter > 0 && (
                <button
                  type="button"
                  onClick={continueMistakes}
                  disabled={setActionLoading || mistakesFetching}
                  className="px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium shadow-sm transition-colors cursor-pointer"
                >
                  {setActionLoading || mistakesFetching
                    ? 'Φόρτωση…'
                    : t.mistakes.continue.replace('{remaining}', remainingAfter)}
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={tryAgain}
                disabled={setActionLoading}
                className="px-4 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-medium hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-brand-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {t.changeSettings}
              </button>
              <button
                type="button"
                onClick={redoRandom}
                disabled={setActionLoading}
                className="px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium shadow-sm transition-colors"
              >
                {setActionLoading ? 'Φόρτωση…' : t.tryAgain}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {questions.map((q, i) => (
          <ReviewCard key={q.id} index={i + 1} question={q} attemptId={attempt.attemptId} />
        ))}
      </div>
    </div>
  )
}

export default Results
