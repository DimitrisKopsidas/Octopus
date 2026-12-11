// Quiz attempts, history, counts & home stats (v2) TanStack Query hooks.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { attemptsApi, coursesApi, usersApi } from '../../lib/api'
import { qk, toMessage } from '../../lib/queryClient'
import { useMe } from './auth'

const isNotFound = (err) => err?.response?.status === 404

export function useHomeStats() {
  const tests = useQuery({
    queryKey: qk.attempts.count(),
    queryFn: attemptsApi.count,
    retry: false,
  })
  const courses = useQuery({
    queryKey: qk.courses.countWithContent(),
    queryFn: coursesApi.countWithContent,
    retry: false,
  })
  const users = useQuery({
    queryKey: qk.users.countActive(),
    queryFn: usersApi.countActive,
    retry: false,
  })
  return {
    tests: tests.data ?? null,
    courses: courses.data ?? null,
    users: users.data ?? null,
  }
}

export function useMyAttempts(params = { page: 0, size: 20 }, fallbackError = 'Σφάλμα φόρτωσης ιστορικού κουίζ') {
  const { user } = useMe()
  const q = useQuery({
    queryKey: qk.attempts.list(params),
    queryFn: () => attemptsApi.listMine(params),
    enabled: Boolean(user),
    placeholderData: (prev) => prev,
  })
  return {
    ...q,
    attempts: q.data?.content ?? [],
    page: q.data?.number ?? 0,
    totalPages: q.data?.totalPages ?? 0,
    totalElements: q.data?.totalElements ?? 0,
    error: q.error ? toMessage(q.error, fallbackError) : null,
  }
}

export function useMyAttempt(attemptId, fallbackError = 'Σφάλμα φόρτωσης προσπάθειας') {
  const { user } = useMe()
  const q = useQuery({
    queryKey: qk.attempts.detail(attemptId),
    queryFn: () => attemptsApi.getMine(attemptId),
    enabled: Boolean(user) && Boolean(attemptId),
    retry: (count, err) => !isNotFound(err) && err?.response?.status !== 409 && count < 1,
  })
  const notFound = isNotFound(q.error)
  return {
    ...q,
    attemptDetail: q.data ?? null,
    notFound,
    error: q.error && !notFound ? toMessage(q.error, fallbackError) : null,
  }
}

export function useCourseAttemptsCount(courseId) {
  const q = useQuery({
    queryKey: qk.attempts.courseCount(courseId),
    queryFn: () => attemptsApi.countByCourse(courseId),
    enabled: courseId != null,
    retry: false,
  })
  return q.data ?? null
}

export function useMistakesCount(
  courseId,
  fallbackError = 'Σφάλμα φόρτωσης λαθών',
  { enabled = true } = {},
) {
  const { user } = useMe()
  const q = useQuery({
    queryKey: qk.attempts.mistakesCount(courseId),
    queryFn: () => attemptsApi.getMistakesCount(courseId),
    enabled: enabled && Boolean(user) && courseId != null,
    staleTime: 0,
  })
  return {
    ...q,
    counts: q.data ?? null,
    error: q.error ? toMessage(q.error, fallbackError) : null,
  }
}

export function useSubmitAttempt() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ attemptId, answers }) => attemptsApi.submit(attemptId, answers),
    onSuccess: (detail) => {
      if (detail?.attempt?.attemptId) {
        qc.setQueryData(qk.attempts.detail(detail.attempt.attemptId), detail)
      }
      qc.removeQueries({ queryKey: ['attempts', 'mistakesCount'] })
      qc.invalidateQueries({ queryKey: qk.attempts.all })
      qc.invalidateQueries({ queryKey: qk.community.all })
      qc.invalidateQueries({ queryKey: qk.leaderboard.all })
    },
  })
}
