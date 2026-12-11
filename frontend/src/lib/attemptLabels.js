// Shared display helpers for exam-type and attempt-mode badges across quizzes, test, and results.

export function examTypeMeta(examType) {
  if (examType === 'MIDTERM') {
    return {
      label: 'Πρόοδος',
      shortLabel: 'Πρόοδος',
      tone: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300',
    }
  }
  if (examType === 'EXAM') {
    return {
      label: 'Τελική Εξέταση',
      shortLabel: 'Τελική',
      tone: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
    }
  }
  return {
    label: 'Όλα (Μικτό)',
    shortLabel: 'Μικτό',
    tone: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300',
  }
}

export function attemptModeBadge(attempt, setLabel = 'Σετ {n}') {
  if (attempt?.setNum != null) {
    return {
      label: setLabel.replace('{n}', attempt.setNum),
      tone: 'bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300',
    }
  }
  if (attempt?.mistakes) {
    return {
      label: 'Quiz Λαθών',
      tone: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300',
    }
  }
  return {
    label: 'Προσομοίωση',
    tone: 'bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300',
  }
}

export function mistakesCountForExamType(counts, examType) {
  if (!counts) return null
  if (examType === 'EXAM') return counts.examCount ?? 0
  if (examType === 'MIDTERM') return counts.midtermCount ?? 0
  return counts.totalCount ?? 0
}
