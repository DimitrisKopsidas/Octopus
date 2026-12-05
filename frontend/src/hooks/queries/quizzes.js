// Backend-managed quiz sets (v2) TanStack Query hooks.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { quizzesApi } from '../../lib/api'
import { qk, toMessage } from '../../lib/queryClient'

export function useCourseQuizzes(courseId, fallbackError = 'Σφάλμα φόρτωσης σετ κουίζ') {
  const q = useQuery({
    queryKey: qk.quizzes.byCourse(courseId),
    queryFn: () => quizzesApi.listByCourse(courseId),
    enabled: courseId != null,
  })
  return { ...q, quizzes: q.data ?? [], error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useQuizDetail(quizId, fallbackError = 'Σφάλμα φόρτωσης σετ') {
  const q = useQuery({
    queryKey: qk.quizzes.detail(quizId),
    queryFn: () => quizzesApi.get(quizId),
    enabled: Boolean(quizId),
  })
  return { ...q, quiz: q.data ?? null, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useCreateQuiz(courseId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload) => quizzesApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.quizzes.byCourse(courseId) })
    },
  })
}

export function useReplaceQuiz(courseId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ quizId, payload }) => quizzesApi.replace(quizId, payload),
    onSuccess: (_, { quizId }) => {
      qc.invalidateQueries({ queryKey: qk.quizzes.byCourse(courseId) })
      qc.removeQueries({ queryKey: qk.quizzes.detail(quizId) })
    },
  })
}

export function useDeleteQuiz(courseId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (quizId) => quizzesApi.remove(quizId),
    onSuccess: (_, quizId) => {
      qc.invalidateQueries({ queryKey: qk.quizzes.byCourse(courseId) })
      qc.removeQueries({ queryKey: qk.quizzes.detail(quizId) })
    },
  })
}

export function useGenerateQuizzes(courseId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (examType) => quizzesApi.generate(courseId, examType),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.quizzes.byCourse(courseId) })
    },
  })
}
