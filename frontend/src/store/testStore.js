// Zustand store for the active test session (questions, answers, flags) with sessionStorage persistence. Used by Test, Results, CourseStart.
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

const initialState = {
  attemptId: null,       // UUID from backend
  quizId: null,          // UUID of fixed quiz, null for custom attempt
  courseId: null,
  courseName: '',
  examType: 'EXAM',      // 'EXAM' | 'MIDTERM' | null (mixed mistakes quiz)
  setNum: null,          // 1-indexed set number, null for custom / mistakes attempt
  isMistakes: false,     // true for mistakes-review attempts
  nextQuizId: null,      // UUID of next quiz in same examType, null if none
  count: 0,
  durationSeconds: null, // null = no timer (kept for redo with same timer)
  expiresAt: null,       // ISO timestamp from backend, null = no timer
  questions: [],
  currentIndex: 0,
  answers: {},           // { [questionId]: answerId | answerId[] } — array for multi-select questions
  flaggedIds: new Set(), // questionIds flagged for review
  startedAt: null,
  endedAt: null,
  submittedResult: null, // AttemptDetailDto from POST /api/v2/attempts/{id}/submit
}

// Απαντήσεις που αναφέρονται σε άλλες («Όλα τα παραπάνω», «Κανένα από τα παραπάνω»)
// χάνουν το νόημά τους αν αλλάξει η σειρά, οπότε τέτοιες ερωτήσεις μένουν όπως είναι.
const POSITIONAL_ANSWER = /παραπάνω|παραπανω|προηγούμεν|προηγουμεν|above|previous/i

function shuffled(list) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// Ανακατεύει τις απαντήσεις μία φορά στην αρχή του quiz. Αποθηκεύονται έτσι στο store,
// άρα η σειρά μένει ίδια σε refresh και στην ανασκόπηση των αποτελεσμάτων.
function shuffleAnswers(questions) {
  return questions.map((q) => {
    if (!Array.isArray(q.answers) || q.answers.some((a) => POSITIONAL_ANSWER.test(a.title ?? ''))) return q
    return { ...q, answers: shuffled(q.answers) }
  })
}

export const useTestStore = create(
  persist(
    (set) => ({
      ...initialState,

      startSession: ({
        attemptId,
        quizId = null,
        courseId,
        courseName,
        examType = 'EXAM',
        setNum = null,
        isMistakes = false,
        nextQuizId = null,
        count,
        durationSeconds = null,
        expiresAt = null,
        questions,
      }) =>
        set({
          attemptId,
          quizId,
          courseId,
          courseName,
          examType,
          setNum,
          isMistakes,
          nextQuizId,
          count: count ?? questions.length,
          durationSeconds,
          expiresAt,
          questions: shuffleAnswers(questions),
          currentIndex: 0,
          answers: {},
          flaggedIds: new Set(),
          startedAt: Date.now(),
          endedAt: null,
          submittedResult: null,
        }),

      // Single-correct questions: store one id, replacing any previous choice.
      selectAnswer: (questionId, answerId) =>
        set((state) => ({
          answers: { ...state.answers, [questionId]: answerId },
        })),

      // Multiple-correct questions: toggle an id within an array.
      // When the array empties, the question becomes "unanswered" again.
      toggleAnswer: (questionId, answerId) =>
        set((state) => {
          const cur = state.answers[questionId]
          const arr = Array.isArray(cur) ? cur : cur == null ? [] : [cur]
          const nextArr = arr.includes(answerId)
            ? arr.filter((id) => id !== answerId)
            : [...arr, answerId]
          const next = { ...state.answers }
          if (nextArr.length === 0) delete next[questionId]
          else next[questionId] = nextArr
          return { answers: next }
        }),

      clearAnswer: (questionId) =>
        set((state) => {
          if (state.answers[questionId] == null) return {}
          const next = { ...state.answers }
          delete next[questionId]
          return { answers: next }
        }),

      toggleFlag: (questionId) =>
        set((state) => {
          const next = new Set(state.flaggedIds)
          if (next.has(questionId)) next.delete(questionId)
          else next.add(questionId)
          return { flaggedIds: next }
        }),

      goNext: () =>
        set((state) => ({
          currentIndex: Math.min(state.currentIndex + 1, state.questions.length - 1),
        })),

      goPrev: () =>
        set((state) => ({
          currentIndex: Math.max(state.currentIndex - 1, 0),
        })),

      goTo: (index) =>
        set((state) => ({
          currentIndex: Math.max(0, Math.min(index, state.questions.length - 1)),
        })),

      setSubmittedResult: (submittedResult) =>
        set({ submittedResult, endedAt: Date.now() }),

      reset: () => set({ ...initialState, flaggedIds: new Set() }),
    }),
    {
      name: 'octopus-test-session',
      storage: createJSONStorage(() => sessionStorage),
      // Only persist data fields (Set serialized as Array)
      partialize: (state) => ({
        attemptId: state.attemptId,
        quizId: state.quizId,
        courseId: state.courseId,
        courseName: state.courseName,
        examType: state.examType,
        setNum: state.setNum,
        isMistakes: state.isMistakes,
        nextQuizId: state.nextQuizId,
        count: state.count,
        durationSeconds: state.durationSeconds,
        expiresAt: state.expiresAt,
        questions: state.questions,
        currentIndex: state.currentIndex,
        answers: state.answers,
        flaggedIds: [...state.flaggedIds],
        startedAt: state.startedAt,
        endedAt: state.endedAt,
        submittedResult: state.submittedResult,
      }),
      // Rehydrate Set from Array
      merge: (persisted, current) => ({
        ...current,
        ...(persisted || {}),
        flaggedIds: new Set(persisted?.flaggedIds || []),
      }),
    }
  )
)
