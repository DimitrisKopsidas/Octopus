// Course landing page: 3-step journey (study/systematic/sandbox). Logic in useCourseStart. Route: /courses/:courseId/start
import { useLocation, useParams } from 'react-router-dom'
import { GraduationCap, CheckCircle2 } from 'lucide-react'
import { buildBackTo } from '../lib/courseFilterParams'
import { useCourseStart } from '../hooks/useCourseStart'
import { useMe, useCourseProgress, useToggleFavoriteCourse, useTogglePassedCourse, useCourseAttemptsCount } from '../hooks/queries'
import { toast } from '../store/toastStore'
import BackButton from '../components/ui/BackButton'
import CourseStartSkeleton from '../components/course/CourseStartSkeleton'
import CourseInfoCard from '../components/course/CourseInfoCard'
import CourseToggleButton from '../components/course/CourseToggleButton'
import TipsCard from '../components/course/TipsCard'
import CourseFixesAnnouncement from '../components/course/CourseFixesAnnouncement'
import ErrorState from '../components/ui/ErrorState'
import JourneyHero from '../components/course/JourneyHero'
import SystematicStudyPanel from '../components/course/SystematicStudyPanel'
import SandboxPanel from '../components/course/SandboxPanel'
import StudyMaterialPanel from '../components/course/StudyMaterialPanel'
import MistakesQuizPanel from '../components/course/MistakesQuizPanel'
import t from '../content/courseStart.json'

function CourseStart() {
  const { courseId } = useParams()
  const location = useLocation()
  const backTo = buildBackTo('/courses', location.state?.fromSearch)
  const { user } = useMe()
  const { progress } = useCourseProgress(courseId)
  const attemptsCount = useCourseAttemptsCount(courseId)
  const toggleFavorite = useToggleFavoriteCourse()
  const togglePassed = useTogglePassedCourse()

  const isFavorite = Boolean(progress?.isFavorite)
  const isPassed = Boolean(progress?.isPassed)
  const isFavoriteLoading = toggleFavorite.isPending && String(toggleFavorite.variables) === String(courseId)
  const isPassedLoading = togglePassed.isPending && String(togglePassed.variables) === String(courseId)

  const handleFavoriteClick = () => {
    if (!user) {
      toast.info('Συνδέσου για να παρακολουθείς μαθήματα.')
      return
    }
    toggleFavorite.mutate(courseId)
  }

  const handlePassedClick = () => {
    if (!user) {
      toast.info('Συνδέσου για να σημειώσεις μαθήματα ως περασμένα.')
      return
    }
    togglePassed.mutate(courseId)
  }

  const {
    course, settings, loading, error, onRetry,
    activeTab, setActiveTab,
    examType, setExamType, hasMidterm,
    totalCourseQuestions, SET_SIZE, quizzes, sandboxMax,
    count, setCount, durationSeconds, setDurationSeconds, timerOptions,
    canStart, starting, handleStart, handleStartQuiz,
    mistakes, mistakesScope, setMistakesScope, mistakesDurationSeconds, setMistakesDurationSeconds, handleStartMistakes,
  } = useCourseStart(courseId)

  return (
    <div>
      <div className="mb-6">
        <BackButton to={backTo} label={t.backLabel} />
      </div>

      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-200">
            {course ? course.name : t.fallbackTitle.replace('{courseId}', courseId)}
          </h1>
          {course && (
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t.subheader.replace('{id}', course.id).replace('{semester}', course.semester)}
            </p>
          )}
        </div>

        {course && (
          <div className="flex items-center gap-1 self-start sm:self-auto shrink-0">
            <CourseToggleButton
              icon={GraduationCap}
              tone="amber"
              size="lg"
              active={isFavorite}
              pending={isFavoriteLoading}
              onClick={handleFavoriteClick}
              label={isFavorite ? 'Αφαίρεση από τα παρακολουθούμενα' : 'Παρακολούθηση μαθήματος'}
            />

            {user && (
              <CourseToggleButton
                icon={CheckCircle2}
                tone="brand"
                size="lg"
                active={isPassed}
                pending={isPassedLoading}
                onClick={handlePassedClick}
                label={isPassed ? 'Σήμανση ως μη περασμένο' : 'Σήμανση ως περασμένο'}
              />
            )}
          </div>
        )}
      </div>

      {loading && <CourseStartSkeleton />}

      {error && !loading && (
        <ErrorState message={error} onRetry={onRetry} />
      )}

      {!loading && !error && totalCourseQuestions === 0 && (
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
          <p className="text-slate-600 dark:text-slate-400 mb-1">{t.emptyCourse.title}</p>
          <p className="text-sm text-slate-500 dark:text-slate-500">{t.emptyCourse.hint}</p>
        </div>
      )}

      {!loading && !error && totalCourseQuestions > 0 && (
        <>
          <CourseFixesAnnouncement key={courseId} courseId={courseId} />
          <JourneyHero activeTab={activeTab} onSelect={setActiveTab} />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
            <div className="md:col-span-2 space-y-6">
              {activeTab === 'study' && <StudyMaterialPanel courseId={courseId} setSize={SET_SIZE} />}

              {activeTab === 'systematic' && (
                <SystematicStudyPanel
                  quizzes={quizzes}
                  examType={examType}
                  onExamTypeChange={setExamType}
                  hasMidterm={hasMidterm}
                  defaultTimerMinutes={settings?.defaultTimerMinutes}
                  starting={starting}
                  onStartQuiz={handleStartQuiz}
                />
              )}

              {activeTab === 'sandbox' && (
                <SandboxPanel
                  max={sandboxMax}
                  examType={examType}
                  onExamTypeChange={setExamType}
                  hasMidterm={hasMidterm}
                  count={count}
                  setCount={setCount}
                  durationSeconds={durationSeconds}
                  setDurationSeconds={setDurationSeconds}
                  timerOptions={timerOptions}
                  starting={starting}
                  canStart={canStart}
                  onStart={handleStart}
                />
              )}

              {activeTab === 'mistakes' && (
                <MistakesQuizPanel
                  isLoggedIn={mistakes.isLoggedIn}
                  loading={mistakes.loading}
                  error={mistakes.error}
                  counts={mistakes.counts}
                  hasMidterm={hasMidterm}
                  scope={mistakesScope}
                  onScopeChange={setMistakesScope}
                  durationSeconds={mistakesDurationSeconds}
                  setDurationSeconds={setMistakesDurationSeconds}
                  timerOptions={timerOptions}
                  starting={starting}
                  onStart={handleStartMistakes}
                  onRetry={mistakes.onRetry}
                  onGoToQuizzes={() => setActiveTab('systematic')}
                />
              )}
            </div>

            <aside className="space-y-4">
              <CourseInfoCard
                course={course}
                questionCount={totalCourseQuestions}
                attemptsCount={attemptsCount}
                isFavorite={isFavorite}
                isPassed={isPassed}
              />
              <TipsCard />
            </aside>
          </div>
        </>
      )}
    </div>
  )
}

export default CourseStart
