// Admin panel for managing v2 quiz sets of a course (list, auto-generate, create, edit, delete). Used by AdminCourse.
import { useMemo, useState } from 'react'
import { extractErrorMessage } from '../../lib/api'
import { useCourseQuizzes, useDeleteQuiz, useGenerateQuizzes } from '../../hooks/queries'
import Modal from '../ui/Modal'
import ConfirmModal from '../ui/ConfirmModal'
import ErrorState from '../ui/ErrorState'
import Skeleton from '../ui/Skeleton'
import QuizEditorModal from './QuizEditorModal'
import { toast } from '../../store/toastStore'

function AdminQuizzesPanel({ courseId, questions, questionSetSize }) {
  const { quizzes, isPending, error, refetch } = useCourseQuizzes(courseId)
  const deleteQuiz = useDeleteQuiz(courseId)
  const generateQuizzes = useGenerateQuizzes(courseId)

  const [examType, setExamType] = useState('EXAM')
  const [editorState, setEditorState] = useState({ open: false, quizId: null })
  const [deleteTarget, setDeleteTarget] = useState(null)

  const filtered = useMemo(
    () => quizzes.filter((q) => q.examType === examType),
    [quizzes, examType]
  )

  const examCount = quizzes.filter((q) => q.examType === 'EXAM').length
  const midtermCount = quizzes.filter((q) => q.examType === 'MIDTERM').length

  async function handleGenerate() {
    try {
      const createdOrUpdated = await generateQuizzes.mutateAsync(examType)
      if (!createdOrUpdated || createdOrUpdated.length === 0) {
        toast.info('Όλες οι ενεργές ερωτήσεις αυτής της κατηγορίας ανήκουν ήδη σε κάποιο σετ.')
      } else {
        toast.success(`Ενημερώθηκαν/δημιουργήθηκαν ${createdOrUpdated.length} σετ!`)
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Σφάλμα αυτόματης δημιουργίας σετ.'))
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    try {
      await deleteQuiz.mutateAsync(deleteTarget.id)
      setDeleteTarget(null)
      toast.success('Το σετ διαγράφηκε.')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Σφάλμα διαγραφής σετ.'))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setExamType('EXAM')}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              examType === 'EXAM'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            Τελική Εξέταση ({examCount})
          </button>
          <button
            type="button"
            onClick={() => setExamType('MIDTERM')}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              examType === 'MIDTERM'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            Πρόοδος ({midtermCount})
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generateQuizzes.isPending}
            title={`Δημιουργεί αυτόματα σετ των ${questionSetSize || 25} ερωτήσεων από όσες δεν ανήκουν ακόμα σε σετ`}
            className="px-3.5 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-medium hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-brand-300 disabled:opacity-50 transition-colors"
          >
            {generateQuizzes.isPending ? 'Δημιουργία…' : '✨ Αυτόματη δημιουργία σετ'}
          </button>
          <button
            type="button"
            onClick={() => setEditorState({ open: true, quizId: null })}
            className="px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium shadow-sm transition-colors"
          >
            + Νέο Σετ
          </button>
        </div>
      </div>

      {isPending && !error && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      )}

      {error && !isPending && <ErrorState message={error} onRetry={refetch} />}

      {!isPending && !error && filtered.length === 0 && (
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
          <p className="text-slate-600 dark:text-slate-400 mb-1">
            Δεν υπάρχουν σετ για {examType === 'MIDTERM' ? 'Πρόοδο' : 'Τελική Εξέταση'} ακόμα.
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-500">
            Πάτησε «Αυτόματη δημιουργία σετ» για να σπάσεις τις ερωτήσεις ανά {questionSetSize || 25}, ή φτιάξε ένα χειροκίνητα.
          </p>
        </div>
      )}

      {!isPending && !error && filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((quiz) => (
            <div
              key={quiz.id}
              className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                    Σετ #{quiz.setNum}
                  </h3>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                      quiz.questionCount === 0
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                        : 'bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300'
                    }`}
                  >
                    {quiz.questionCount} {quiz.questionCount === 1 ? 'ερώτηση' : 'ερωτήσεις'}
                  </span>
                </div>
                {quiz.updated && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Ενημερώθηκε: {new Date(quiz.updated).toLocaleDateString('el-GR')}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditorState({ open: true, quizId: quiz.id })}
                  className="text-sm px-2.5 py-1 rounded-md text-brand-700 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-950/30 font-medium transition-colors"
                >
                  Επεξεργασία
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(quiz)}
                  className="text-sm px-2.5 py-1 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-medium transition-colors"
                >
                  Διαγραφή
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={editorState.open}
        onClose={() => setEditorState({ open: false, quizId: null })}
        title={editorState.quizId ? 'Επεξεργασία Σετ Κουίζ' : 'Νέο Σετ Κουίζ'}
        size="lg"
      >
        <QuizEditorModal
          courseId={courseId}
          editingQuizId={editorState.quizId}
          defaultExamType={examType}
          existingQuizzes={quizzes}
          allQuestions={questions}
          onSaved={(wasEdit) => {
            setEditorState({ open: false, quizId: null })
            toast.success(wasEdit ? 'Το σετ ενημερώθηκε.' : 'Το σετ δημιουργήθηκε.')
          }}
          onCancel={() => setEditorState({ open: false, quizId: null })}
        />
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleteQuiz.isPending) setDeleteTarget(null) }}
        onConfirm={confirmDelete}
        title="Διαγραφή Σετ Κουίζ"
        message={
          deleteTarget && (
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              Θέλεις σίγουρα να διαγράψεις το <strong>Σετ #{deleteTarget.setNum}</strong>; Οι ερωτήσεις του μαθήματος και το ιστορικό των χρηστών δεν διαγράφονται.
            </p>
          )
        }
        confirmLabel="Διαγραφή"
        cancelLabel="Ακύρωση"
        variant="danger"
        confirming={deleteQuiz.isPending}
      />
    </div>
  )
}

export default AdminQuizzesPanel
