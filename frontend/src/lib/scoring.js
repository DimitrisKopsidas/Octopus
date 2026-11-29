// Shared answer helpers for Test, StudyQuestionCard and v2 attempt submit.
//
// In v2, the backend sends `question.multiSelect` (without exposing `isCorrect`).
// Study mode still has `isCorrect`, so we fall back to counting correct answers.

export function getCorrectAnswerIds(question) {
  return (question?.answers || []).filter((a) => a.isCorrect).map((a) => a.id)
}

// True when the question expects more than one correct answer.
export function isMultiAnswer(question) {
  if (typeof question?.multiSelect === 'boolean') return question.multiSelect
  return getCorrectAnswerIds(question).length > 1
}

// Normalise a stored answer (scalar id | array of ids | null) to an id array.
export function getChosenIds(chosen) {
  if (chosen == null) return []
  return Array.isArray(chosen) ? chosen : [chosen]
}

// Convert testStore answers ({ [questionId]: id | id[] }) to v2 submit payload ({ [questionId]: id[] }).
export function toSubmitAnswersPayload(answers) {
  const out = {}
  for (const [qId, val] of Object.entries(answers || {})) {
    const ids = getChosenIds(val)
    if (ids.length > 0) out[qId] = ids
  }
  return out
}
