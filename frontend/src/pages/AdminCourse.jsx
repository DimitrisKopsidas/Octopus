// Admin page for one course: question list + create/edit/delete + settings modals. Route: /admin/courses/:courseId
import { useMemo, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { extractErrorMessage } from '../lib/api'
import { buildBackTo } from '../lib/courseFilterParams'
import { useCourse, useCourseQuestions, useCourseQuizzes, useDeleteQuestion } from '../hooks/queries'
import Modal from '../components/ui/Modal'
import ConfirmModal from '../components/ui/ConfirmModal'
import BackButton from '../components/ui/BackButton'
import QuestionForm from '../components/question/QuestionForm'
import QuestionImportForm from '../components/question/QuestionImportForm'
import QuestionCard from '../components/question/QuestionCard'
import QuestionCardSkeleton from '../components/question/QuestionCardSkeleton'
import ErrorState from '../components/ui/ErrorState'
import CourseSettingsForm from '../components/course/CourseSettingsForm'
import AdminQuizzesPanel from '../components/course/AdminQuizzesPanel'
import { toast } from '../store/toastStore'
import t from '../content/adminCourse.json'

function AdminCourse() {
  const { courseId } = useParams()
  const location = useLocation()
  const backTo = buildBackTo('/control-panel/courses', location.state?.fromSearch)

  const { course } = useCourse(courseId, t.errorFallback)
  const {
    questions,
    error,
    isPending,
    refetch: retryQuestions,
  } = useCourseQuestions(courseId, t.errorFallback)
  const { quizzes } = useCourseQuizzes(courseId)

  // Deleting invalidates the question list, settingsInfo and the with-content
  // set in one place — see useInvalidateCourseContent in hooks/queries.js.
  const deleteMutation = useDeleteQuestion(courseId)
  const deleting = deleteMutation.isPending

  const loading = isPending && !error

  const [activeTab, setActiveTab] = useState('questions') // 'questions' | 'quizzes'
  const [examFilter, setExamFilter] = useState('ALL') // 'ALL' | 'EXAM' | 'MIDTERM'
  const [modalState, setModalState] = useState({ open: false, editing: null })
  const [settingsOpen, setSettingsOpen] = useState(false)
  // Create modal shows either the single-question form or the JSON import.
  const [createMode, setCreateMode] = useState('form')
  const [deleteTarget, setDeleteTarget] = useState(null)

  const hasMidtermQuestions = useMemo(
    () => questions.some((q) => q.examType === 'MIDTERM'),
    [questions]
  )
  const visibleQuestions = useMemo(
    () => (examFilter === 'ALL' ? questions : questions.filter((q) => (q.examType || 'EXAM') === examFilter)),
    [questions, examFilter]
  )

  const openCreate = () => { setCreateMode('form'); setModalState({ open: true, editing: null }) }
  const openEdit = (question) => setModalState({ open: true, editing: question })
  const closeModal = () => { setModalState({ open: false, editing: null }); setCreateMode('form') }
  const requestDelete = (question) => setDeleteTarget(question)
  const cancelDelete = () => { if (!deleting) setDeleteTarget(null) }

  async function confirmDelete() {
    if (!deleteTarget) return
    try {
      await deleteMutation.mutateAsync(deleteTarget.id)
      setDeleteTarget(null)
      toast.success(t.toast.questionDeleted)
    } catch (err) {
      toast.error(`${t.delete.failurePrefix} ${extractErrorMessage(err, '')}`)
    }
  }

  const title = course ? course.name : t.fallbackTitle.replace('{courseId}', courseId)

  return (
    <div>
      <div className="mb-6">
        <BackButton to={backTo} label={t.backLabel} />
      </div>

      <div className="mb-8 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-200">{title}</h1>
          {course && (
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t.subheader
                .replace('{id}', course.id)
                .replace('{semester}', course.semester)
                .replace('{count}', questions.length)
                .replace('{setSize}', course.questionSetSize)
                .replace('{timer}', course.defaultTimerMinutes)}
            </p>
          )}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            disabled={!course}
            className="px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-brand-300 transition-colors disabled:opacity-50"
          >
            <span aria-hidden="true">⚙</span> {t.settingsButton}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white font-medium transition-colors shadow-sm"
          >
            {t.newQuestionButton}
          </button>
        </div>
      </div>

      {/* Section tabs: Questions | Quiz Sets */}
      <div className="mb-6 flex items-center justify-between gap-3 flex-wrap border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'questions'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            Ερωτήσεις ({questions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('quizzes')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'quizzes'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            Σετ Κουίζ ({quizzes.length})
          </button>
        </div>

        {activeTab === 'questions' && hasMidtermQuestions && (
          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 text-xs font-medium">
            {[
              { id: 'ALL', label: 'Όλες' },
              { id: 'EXAM', label: 'Τελική' },
              { id: 'MIDTERM', label: 'Πρόοδος' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setExamFilter(f.id)}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  examFilter === f.id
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

      {activeTab === 'quizzes' ? (
        <AdminQuizzesPanel
          courseId={courseId}
          questions={questions}
          questionSetSize={course?.questionSetSize}
        />
      ) : (
        <>
          {loading && (
            <div role="status" aria-label={t.loading} className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => <QuestionCardSkeleton key={i} />)}
            </div>
          )}

          {error && !loading && (
            <ErrorState message={error} onRetry={retryQuestions} />
          )}

          {!loading && !error && visibleQuestions.length === 0 && (
            <div className="rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
              <p className="text-slate-600 dark:text-slate-400 mb-1">{t.empty.title}</p>
              <p className="text-sm text-slate-500 dark:text-slate-500">{t.empty.hint}</p>
            </div>
          )}

          <div className="space-y-4">
            {visibleQuestions.map((q, idx) => (
              <QuestionCard
                key={q.id}
                index={idx + 1}
                question={q}
                onEdit={() => openEdit(q)}
                onDelete={() => requestDelete(q)}
                deleting={deleting && deleteTarget?.id === q.id}
              />
            ))}
          </div>
        </>
      )}

      <Modal
        open={modalState.open}
        onClose={closeModal}
        title={
          modalState.editing
            ? t.modal.editTitle
            : createMode === 'import'
              ? t.modal.importTitle
              : t.modal.createTitle
        }
        size="lg"
      >
        {!modalState.editing && (
          <div className="px-6 pt-4 flex justify-end">
            <button
              type="button"
              onClick={() => setCreateMode(createMode === 'import' ? 'form' : 'import')}
              className="text-sm font-medium text-brand-700 dark:text-brand-400 hover:underline"
            >
              {createMode === 'import' ? t.import.backToForm : t.importButton}
            </button>
          </div>
        )}

        {createMode === 'import' && !modalState.editing ? (
          <QuestionImportForm
            courseId={courseId}
            onImported={closeModal}
            onCancel={closeModal}
          />
        ) : (
          <QuestionForm
            courseId={courseId}
            initialQuestion={modalState.editing}
            onCreated={() => { toast.success(t.toast.questionCreated) }}
            onUpdated={() => { closeModal(); toast.success(t.toast.questionUpdated) }}
            onCancel={closeModal}
          />
        )}
      </Modal>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={t.modal.settingsTitle}
        size="md"
      >
        <CourseSettingsForm
          course={course}
          onSaved={() => {
            setSettingsOpen(false)
            toast.success(t.toast.settingsSaved)
          }}
          onCancel={() => setSettingsOpen(false)}
        />
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={cancelDelete}
        onConfirm={confirmDelete}
        title={t.delete.title}
        message={
          deleteTarget && (
            <div className="space-y-3">
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {t.delete.promptPrefix}
              </p>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-200 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-md px-3 py-2">
                «{deleteTarget.title}»
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.delete.warning}</p>
            </div>
          )
        }
        confirmLabel={t.delete.confirm}
        cancelLabel={t.delete.cancel}
        variant="danger"
        confirming={deleting}
      />
    </div>
  )
}

export default AdminCourse
