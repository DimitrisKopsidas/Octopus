// Course catalogue & settings TanStack Query hooks.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { coursesApi } from '../../lib/api'
import { qk, toMessage } from '../../lib/queryClient'

const toIdSet = (data) => new Set(data.map((c) => c.id))

export function useCourses(fallbackError = 'Σφάλμα φόρτωσης') {
  const q = useQuery({
    queryKey: qk.courses.list(),
    queryFn: coursesApi.list,
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useCoursesWithContent() {
  return useQuery({
    queryKey: qk.courses.withContent(),
    queryFn: coursesApi.listWithContent,
    select: toIdSet,
  })
}

export function useCourse(courseId, fallbackError) {
  const { data, error, isPending, isFetching, refetch } = useCourses(fallbackError)
  const course = data?.find((c) => String(c.id) === String(courseId)) || null
  return { course, error, isPending, isFetching, refetch }
}

export function useUpdateCourseSettings(courseId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload) => coursesApi.update(courseId, payload),
    onSuccess: (updated) => {
      qc.setQueryData(qk.courses.list(), (prev) =>
        prev ? prev.map((c) => (c.id === updated.id ? updated : c)) : prev
      )
      qc.invalidateQueries({ queryKey: qk.questions.settings(courseId) })
    },
  })
}
