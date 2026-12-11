// Question listing, settings metadata & CRUD/import TanStack Query hooks.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { questionsApi } from '../../lib/api'
import { qk, toMessage } from '../../lib/queryClient'

export function useCourseSettings(courseId, fallbackError = 'Σφάλμα φόρτωσης', examType = null) {
  const q = useQuery({
    queryKey: qk.questions.settings(courseId, examType),
    queryFn: () => questionsApi.settingsInfo(courseId, examType),
    enabled: courseId != null,
  })
  return { ...q, settings: q.data ?? null, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useCourseQuestions(courseId, fallbackError = 'Σφάλμα φόρτωσης') {
  const q = useQuery({
    queryKey: qk.questions.byCourse(courseId),
    queryFn: () => questionsApi.listByCourse(courseId),
    enabled: courseId != null,
  })
  return { ...q, questions: q.data ?? [], error: q.error ? toMessage(q.error, fallbackError) : null }
}

function useInvalidateCourseContent() {
  const qc = useQueryClient()
  return (courseId) => {
    qc.invalidateQueries({ queryKey: qk.questions.byCourse(courseId) })
    qc.invalidateQueries({ queryKey: qk.questions.settings(courseId) })
    qc.invalidateQueries({ queryKey: qk.quizzes.byCourse(courseId) })
    qc.invalidateQueries({ queryKey: qk.courses.withContent() })
    qc.invalidateQueries({ queryKey: qk.courses.countWithContent() })
    qc.invalidateQueries({ queryKey: qk.leaderboard.all })
    qc.invalidateQueries({ queryKey: qk.reports.all })
  }
}

export function useCreateQuestion(courseId) {
  const invalidate = useInvalidateCourseContent()
  return useMutation({
    mutationFn: async ({ payload, imageFile }) => {
      const created = await questionsApi.create(payload)
      if (imageFile && created?.id != null) {
        await questionsApi.uploadImage(created.id, imageFile)
      }
      return created
    },
    onSuccess: () => invalidate(courseId),
  })
}

export function useUpdateQuestion(courseId) {
  const invalidate = useInvalidateCourseContent()
  return useMutation({
    mutationFn: async ({ id, payload, imageFile, hadImage, keepImageUrl }) => {
      const updated = await questionsApi.update(id, payload)
      if (imageFile) {
        await questionsApi.uploadImage(id, imageFile)
      } else if (hadImage && !keepImageUrl) {
        await questionsApi.deleteImage(id)
      }
      return updated
    },
    onSuccess: () => invalidate(courseId),
  })
}

export function useImportQuestions(courseId) {
  const invalidate = useInvalidateCourseContent()
  return useMutation({
    mutationFn: (payload) => questionsApi.importToCourse(courseId, payload),
    onSuccess: () => invalidate(courseId),
  })
}

export function useDeleteQuestion(courseId) {
  const invalidate = useInvalidateCourseContent()
  return useMutation({
    mutationFn: (questionId) => questionsApi.remove(questionId),
    onSuccess: () => invalidate(courseId),
  })
}
