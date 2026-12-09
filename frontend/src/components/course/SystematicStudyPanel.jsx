// Backend-managed quiz set cards grouped by examType. Used by CourseStart (step 2).
import t from '../../content/courseStart.json'

function SystematicStudyPanel({
  quizzes,
  examType,
  onExamTypeChange,
  hasMidterm,
  defaultTimerMinutes,
  starting,
  onStartQuiz,
}) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-6">
      <div className="rounded-lg bg-brand-50 dark:bg-brand-950/30 border border-brand-100 dark:border-brand-900/60 p-4">
        <h3 className="font-semibold text-brand-900 dark:text-brand-300 text-sm mb-1">
          {t.systematic.explanationTitle}
        </h3>
        <p className="text-xs text-brand-800 dark:text-brand-400 leading-relaxed">
          Κάθε σετ περιέχει συγκεκριμένες ερωτήσεις του μαθήματος. Λύνοντας όλα τα σετ, εξασφαλίζεις ότι έχεις εξασκηθεί σε όλο το διαθέσιμο υλικό χωρίς επαναλήψεις!
        </p>
      </div>

      {hasMidterm && (
        <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => onExamTypeChange('EXAM')}
            className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors text-center ${
              examType === 'EXAM'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Τελική Εξέταση
          </button>
          <button
            type="button"
            onClick={() => onExamTypeChange('MIDTERM')}
            className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors text-center ${
              examType === 'MIDTERM'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Πρόοδος
          </button>
        </div>
      )}

      {quizzes.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">
            Δεν έχουν δημιουργηθεί ακόμα σετ quiz για αυτή την κατηγορία.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-500">
            Μπορείς να εξασκηθείς από την «Προσομοίωση Εξέτασης» με τυχαίες ερωτήσεις.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {quizzes.map((quiz) => (
            <QuizCard
              key={quiz.id}
              quiz={quiz}
              defaultTimerMinutes={defaultTimerMinutes}
              starting={starting}
              onStart={() => onStartQuiz(quiz)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function QuizCard({ quiz, defaultTimerMinutes, starting, onStart }) {
  return (
    <div className="flex flex-col rounded-lg border p-4 shadow-sm transition-all bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-brand-300 dark:hover:border-brand-700">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-slate-200 text-sm">
            {t.systematic.setLabel} {quiz.setNum}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {quiz.questionCount} {quiz.questionCount === 1 ? 'ερώτηση' : 'ερωτήσεις'}
          </p>
          {defaultTimerMinutes != null && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 inline-flex items-center gap-1">
              <span aria-hidden="true">⏱</span>
              {t.systematic.setTimerTemplate.replace('{minutes}', defaultTimerMinutes)}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onStart}
        disabled={starting}
        className="mt-auto w-full py-2 rounded-md text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed bg-brand-600 hover:bg-brand-700 text-white"
      >
        {starting ? t.systematic.loadingSet : t.systematic.startSet}
      </button>
    </div>
  )
}

export default SystematicStudyPanel
