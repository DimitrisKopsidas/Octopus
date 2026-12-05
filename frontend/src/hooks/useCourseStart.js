// Data + derivation + v2 start-attempt logic for the CourseStart page. Used by CourseStart.
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { attemptsApi, extractErrorMessage } from '../lib/api'
import { useTestStore } from '../store/testStore'
import { useCourse, useCourseQuizzes, useCourseSettings } from './queries'
import { toast } from '../store/toastStore'
import t from '../content/courseStart.json'

const TIMER_PRESET_MINUTES = [null, 10, 15, 30]

export function useCourseStart(courseId) {
  const navigate = useNavigate()
  const startSession = useTestStore((s) => s.startSession)

  const {
    course,
    error: coursesError,
    isPending: coursesPending,
    refetch: refetchCourses,
  } = useCourse(courseId, t.errorLoad)

  const {
    settings,
    error: settingsError,
    isPending: settingsLoading,
    refetch: refetchSettings,
  } = useCourseSettings(courseId, t.errorLoad)

  const { settings: examSettings } = useCourseSettings(courseId, t.errorLoad, 'EXAM')
  const { settings: midtermSettings } = useCourseSettings(courseId, t.errorLoad, 'MIDTERM')

  const {
    quizzes: allQuizzes,
    error: quizzesError,
    isPending: quizzesLoading,
    refetch: refetchQuizzes,
  } = useCourseQuizzes(courseId, t.errorLoad)

  const [activeTab, setActiveTab] = useState('study')
  const [examType, setExamType] = useState('EXAM')
  const [selectedCount, setSelectedCount] = useState(null)
  const [selectedDuration, setSelectedDuration] = useState(undefined) // undefined = use course default
  const [starting, setStarting] = useState(false)

  const error = settingsError || coursesError || quizzesError
  const loading = !error && (settingsLoading || coursesPending || quizzesLoading)

  const totalCourseQuestions = settings?.totalQuestionCount || 0
  const SET_SIZE = settings?.setQuestionCount || 25

  const examMax = examSettings?.totalQuestionCount ?? totalCourseQuestions
  const midtermMax = midtermSettings?.totalQuestionCount ?? 0

  const activeQuizzes = useMemo(
    () => allQuizzes.filter((q) => q.questionCount > 0),
    [allQuizzes]
  )

  const hasMidterm = useMemo(
    () => midtermMax > 0 || activeQuizzes.some((q) => q.examType === 'MIDTERM'),
    [midtermMax, activeQuizzes]
  )

  const quizzes = useMemo(
    () => activeQuizzes.filter((q) => q.examType === examType),
    [activeQuizzes, examType]
  )

  const sandboxMax = examType === 'MIDTERM' ? midtermMax : examMax
  const defaultCount = sandboxMax > 0 ? Math.min(10, sandboxMax) : 0
  const count =
    selectedCount == null
      ? defaultCount
      : Math.min(Math.max(1, selectedCount), Math.max(1, sandboxMax))

  const defaultDurationSeconds = settings?.defaultTimerMinutes
    ? settings.defaultTimerMinutes * 60
    : null
  const durationSeconds =
    selectedDuration === undefined ? defaultDurationSeconds : selectedDuration

  const canStart = sandboxMax > 0 && count >= 1 && count <= sandboxMax

  const timerOptions = useMemo(() => {
    const minutesSet = new Set(TIMER_PRESET_MINUTES)
    if (settings?.defaultTimerMinutes != null) minutesSet.add(settings.defaultTimerMinutes)
    const minutes = [...minutesSet].sort((a, b) => {
      if (a == null) return -1
      if (b == null) return 1
      return a - b
    })
    return minutes.map((m) => ({
      value: m == null ? null : m * 60,
      label: m == null ? t.sandbox.timerNone : t.sandbox.timerMinutesTemplate.replace('{minutes}', m),
    }))
  }, [settings])

  function handleExamTypeChange(nextType) {
    setExamType(nextType)
    setSelectedCount(null)
  }

  async function handleStart() {
    if (!canStart || starting) return
    setStarting(true)
    try {
      const timerMinutes = durationSeconds ? Math.round(durationSeconds / 60) : null
      const started = await attemptsApi.startCustom(courseId, {
        examType,
        count,
        timerMinutes,
      })
      startSession({
        attemptId: started.attemptId,
        quizId: null,
        courseId: started.courseId,
        courseName: course?.name || t.fallbackTitle.replace('{courseId}', courseId),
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
      toast.error(extractErrorMessage(err, t.errorStartTest))
      setStarting(false)
    }
  }

  async function handleStartQuiz(quiz) {
    if (starting) return
    setStarting(true)
    try {
      const timerMinutes = settings?.defaultTimerMinutes || null
      const timerSec = timerMinutes ? timerMinutes * 60 : null
      const started = await attemptsApi.startQuiz(
        quiz.id,
        timerMinutes ? { timerMinutes } : {}
      )
      const idx = quizzes.findIndex((q) => q.id === quiz.id)
      const nextQuizId = idx >= 0 && idx + 1 < quizzes.length ? quizzes[idx + 1].id : null
      startSession({
        attemptId: started.attemptId,
        quizId: quiz.id,
        courseId: started.courseId,
        courseName: course?.name || t.fallbackTitle.replace('{courseId}', courseId),
        examType: started.examType,
        setNum: started.setNum,
        nextQuizId,
        count: started.questions.length,
        durationSeconds: timerSec,
        expiresAt: started.expiresAt,
        questions: started.questions,
      })
      navigate(`/test/${courseId}`)
    } catch (err) {
      toast.error(extractErrorMessage(err, t.errorStartSet))
      setStarting(false)
    }
  }

  function onRetry() {
    refetchCourses()
    refetchSettings()
    refetchQuizzes()
  }

  return {
    course,
    settings,
    loading,
    error,
    onRetry,
    activeTab,
    setActiveTab,
    examType,
    setExamType: handleExamTypeChange,
    hasMidterm,
    totalCourseQuestions,
    SET_SIZE,
    quizzes,
    sandboxMax,
    count,
    setCount: setSelectedCount,
    durationSeconds,
    setDurationSeconds: setSelectedDuration,
    timerOptions,
    canStart,
    starting,
    handleStart,
    handleStartQuiz,
  }
}
