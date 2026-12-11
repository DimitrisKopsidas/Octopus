// Create/edit modal for a v2 Quiz set (choose examType, setNum, and ordered questions). Used by AdminQuizzesPanel.
import { useMemo, useState } from 'react'
import { extractErrorMessage } from '../../lib/api'
import { useCreateQuiz, useQuizDetail, useReplaceQuiz } from '../../hooks/queries'

const MAX_QUESTIONS = 200

function nextSetNum(existingQuizzes, examType) {
  const nums = existingQuizzes
    .filter((q) => q.examType === examType)
    .map((q) => q.setNum)
  return nums.length > 0 ? Math.max(...nums) + 1 : 1
}

function QuizEditorModal({ courseId, editingQuizId, defaultExamType = 'EXAM', existingQuizzes, allQuestions, onSaved, onCancel }) {
  const { quiz, isPending, error } = useQuizDetail(editingQuizId)

  if (editingQuizId && isPending) {
    return (
      <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400 animate-pulse">
        Φόρτωση σετ…
      </div>
    )
  }

  if (editingQuizId && error) {
    return (
      <div className="px-6 py-8 text-center space-y-4">
        <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-md text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
        >
          Κλείσιμο
        </button>
      </div>
    )
  }

  // Key forces clean initial state when switching between create / loaded quiz detail.
  return (
    <QuizEditorForm
      key={editingQuizId ? quiz?.id : `new-${defaultExamType}`}
      courseId={courseId}
      initialQuiz={editingQuizId ? quiz : null}
      defaultExamType={defaultExamType}
      existingQuizzes={existingQuizzes}
      allQuestions={allQuestions}
      onSaved={onSaved}
      onCancel={onCancel}
    />
  )
}

function QuizEditorForm({ courseId, initialQuiz, defaultExamType, existingQuizzes, allQuestions, onSaved, onCancel }) {
  const isEdit = Boolean(initialQuiz)
  const [examType, setExamType] = useState(initialQuiz?.examType || defaultExamType)
  const [setNum, setSetNum] = useState(
    initialQuiz ? String(initialQuiz.setNum) : String(nextSetNum(existingQuizzes, defaultExamType))
  )
  const [selectedIds, setSelectedIds] = useState(
    initialQuiz ? initialQuiz.questions.map((q) => q.id) : []
  )
  const [search, setSearch] = useState('')
  const [matchExamTypeOnly, setMatchExamTypeOnly] = useState(true)
  const [error, setError] = useState(null)

  const createQuiz = useCreateQuiz(courseId)
  const replaceQuiz = useReplaceQuiz(courseId)
  const submitting = createQuiz.isPending || replaceQuiz.isPending

  const questionById = useMemo(() => {
    const map = new Map()
    allQuestions.forEach((q) => map.set(q.id, q))
    initialQuiz?.questions?.forEach((q) => {
      if (!map.has(q.id)) map.set(q.id, q)
    })
    return map
  }, [allQuestions, initialQuiz])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const availableQuestions = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return allQuestions.filter((q) => {
      if (selectedSet.has(q.id)) return false
      if (matchExamTypeOnly && (q.examType || 'EXAM') !== examType) return false
      if (needle && !q.title.toLowerCase().includes(needle)) return false
      return true
    })
  }, [allQuestions, selectedSet, matchExamTypeOnly, examType, search])

  function handleExamTypeChange(nextType) {
    setExamType(nextType)
    if (!isEdit) {
      setSetNum(String(nextSetNum(existingQuizzes, nextType)))
    }
  }

  function addQuestion(id) {
    if (selectedIds.length >= MAX_QUESTIONS || selectedSet.has(id)) return
    setSelectedIds((prev) => [...prev, id])
  }

  function removeQuestion(id) {
    setSelectedIds((prev) => prev.filter((x) => x !== id))
  }

  function moveQuestion(idx, delta) {
    const nextIdx = idx + delta
    if (nextIdx < 0 || nextIdx >= selectedIds.length) return
    setSelectedIds((prev) => {
      const copy = [...prev]
      ;[copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]]
      return copy
    })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const parsedSetNum = parseInt(setNum, 10)
    if (!parsedSetNum || parsedSetNum < 1) {
      setError('Ο αριθμός σετ πρέπει να είναι τουλάχιστον 1.')
      return
    }
    if (selectedIds.length === 0) {
      setError('Επίλεξε τουλάχιστον μία ερώτηση για το σετ.')
      return
    }
    setError(null)
    const payload = {
      courseId: Number(courseId),
      examType,
      setNum: parsedSetNum,
      questionIds: selectedIds,
    }
    try {
      if (isEdit) {
        await replaceQuiz.mutateAsync({ quizId: initialQuiz.id, payload })
      } else {
        await createQuiz.mutateAsync(payload)
      }
      onSaved?.(isEdit)
    } catch (err) {
      setError(extractErrorMessage(err, 'Σφάλμα αποθήκευσης σετ.'))
    }
  }

  const tabBase = 'flex-1 py-2 text-sm font-medium rounded-md transition-colors text-center'
  const tabActive = `${tabBase} bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-sm`
  const tabInactive = `${tabBase} text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300`

  return (
    <form onSubmit={handleSubmit} className="flex flex-col">
      <div className="px-6 py-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Κατηγορία εξέτασης
            </label>
            <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => handleExamTypeChange('EXAM')}
                className={examType === 'EXAM' ? tabActive : tabInactive}
              >
                Τελική Εξέταση
              </button>
              <button
                type="button"
                onClick={() => handleExamTypeChange('MIDTERM')}
                className={examType === 'MIDTERM' ? tabActive : tabInactive}
              >
                Πρόοδος
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Αριθμός Σετ
            </label>
            <input
              type="number"
              min={1}
              value={setNum}
              onChange={(e) => setSetNum(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        {isEdit && (
          <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
            Η αποθήκευση δημιουργεί νέα έκδοση του σετ — παλιές προσπάθειες χρηστών παραμένουν άθικτες στο ιστορικό τους.
          </p>
        )}

        {/* Selected questions */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Ερωτήσεις του σετ ({selectedIds.length} / {MAX_QUESTIONS})
            </label>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-xs text-rose-600 dark:text-rose-400 hover:underline"
              >
                Καθαρισμός όλων
              </button>
            )}
          </div>
          {selectedIds.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
              Πρόσθεσε ερωτήσεις από τη λίστα παρακάτω.
            </div>
          ) : (
            <ul className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-950">
              {selectedIds.map((id, idx) => {
                const q = questionById.get(id)
                return (
                  <li key={id} className="px-3 py-2 flex items-center gap-2 text-xs">
                    <span className="text-slate-400 font-mono w-6 shrink-0">{idx + 1}.</span>
                    <span className="flex-1 min-w-0 truncate text-slate-800 dark:text-slate-200">
                      {q?.title || `Ερώτηση #${id}`}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveQuestion(idx, -1)}
                        disabled={idx === 0}
                        title="Πάνω"
                        className="px-1.5 py-0.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveQuestion(idx, 1)}
                        disabled={idx === selectedIds.length - 1}
                        title="Κάτω"
                        className="px-1.5 py-0.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => removeQuestion(id)}
                        title="Αφαίρεση"
                        className="px-1.5 py-0.5 rounded text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        ×
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {/* Available questions picker */}
        <section>
          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Διαθέσιμες ερωτήσεις ({availableQuestions.length})
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={matchExamTypeOnly}
                onChange={(e) => setMatchExamTypeOnly(e.target.checked)}
                className="rounded accent-brand-600"
              />
              Μόνο {examType === 'MIDTERM' ? 'Προόδου' : 'Τελικής Εξέτασης'}
            </label>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Αναζήτηση ερώτησης…"
            className="w-full mb-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <ul className="max-h-52 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-950/50">
            {availableQuestions.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                Δεν βρέθηκαν διαθέσιμες ερωτήσεις.
              </li>
            ) : (
              availableQuestions.map((q) => (
                <li key={q.id} className="px-3 py-2 flex items-center gap-2 text-xs">
                  <span className="flex-1 min-w-0 truncate text-slate-700 dark:text-slate-300">
                    {q.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => addQuestion(q.id)}
                    disabled={selectedIds.length >= MAX_QUESTIONS}
                    className="shrink-0 px-2.5 py-1 rounded bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 hover:bg-brand-100 dark:hover:bg-brand-900/50 font-semibold disabled:opacity-40"
                  >
                    + Προσθήκη
                  </button>
                </li>
              ))
            )}
          </ul>
        </section>

        {error && (
          <div className="rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

      <footer className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 rounded-b-xl">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="px-4 py-2 rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 font-medium transition-colors disabled:opacity-50"
        >
          Ακύρωση
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2 rounded-md bg-brand-600 hover:bg-brand-700 disabled:bg-brand-600/50 disabled:cursor-not-allowed text-white font-medium shadow-sm transition-colors"
        >
          {submitting ? 'Αποθήκευση…' : isEdit ? 'Αποθήκευση αλλαγών' : 'Δημιουργία σετ'}
        </button>
      </footer>
    </form>
  )
}

export default QuizEditorModal
