// TanStack Query hooks for question reports (student reporting + helper/admin pool).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { reportsApi } from '../../lib/api'
import { qk, toMessage } from '../../lib/queryClient'

export function useCreateQuestionReport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ questionId, payload }) => reportsApi.create(questionId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.reports.all })
    },
  })
}

const REPORTS_STALE_MS = 15_000

function cleanQueryParams(params) {
  return Object.fromEntries(
    Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
  )
}

export function useQuestionReports(params, { enabled = true } = {}) {
  const cleanParams = cleanQueryParams(params)
  const q = useQuery({
    queryKey: qk.reports.list(cleanParams),
    queryFn: () => reportsApi.list(cleanParams),
    enabled,
    staleTime: REPORTS_STALE_MS,
  })
  return { ...q, error: q.error ? toMessage(q.error, 'Σφάλμα φόρτωσης αναφορών') : null }
}

export function useMyReports(params, { enabled = true } = {}) {
  const cleanParams = cleanQueryParams(params)
  const q = useQuery({
    queryKey: qk.reports.mine(cleanParams),
    queryFn: () => reportsApi.listMine(cleanParams),
    enabled,
    staleTime: 0,
    refetchOnMount: 'always',
  })
  return { ...q, error: q.error ? toMessage(q.error, 'Σφάλμα φόρτωσης των αναφορών σου') : null }
}

export function useMyUnreadReportsCount({ enabled = true } = {}) {
  const q = useQuery({
    queryKey: qk.reports.myUnreadCount(),
    queryFn: reportsApi.myUnreadCount,
    enabled,
    staleTime: 60_000,
  })
  return {
    ...q,
    unreadCount: q.data?.unreadCount ?? 0,
  }
}

export function useMarkMyReportsSeen() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: reportsApi.markMineSeen,
    onSuccess: (data) => {
      qc.setQueryData(qk.reports.myUnreadCount(), data ?? { unreadCount: 0 })
    },
  })
}

export function usePublicResolvedReports(params, { enabled = true } = {}) {
  const cleanParams = cleanQueryParams(params)
  const q = useQuery({
    queryKey: qk.reports.publicResolved(cleanParams),
    queryFn: () => reportsApi.listPublicResolved(cleanParams),
    enabled,
    staleTime: 60_000,
  })
  return { ...q, error: q.error ? toMessage(q.error, 'Σφάλμα φόρτωσης πρόσφατων διορθώσεων') : null }
}

export function useCourseResolvedUpdates(courseId, userKey = 'guest', { enabled = true } = {}) {
  const q = useQuery({
    queryKey: qk.reports.courseUpdates(courseId, userKey),
    queryFn: () => reportsApi.courseUpdates(courseId),
    enabled: enabled && Boolean(courseId),
    staleTime: 0,
    refetchOnMount: 'always',
  })
  return { ...q, error: q.error ? toMessage(q.error, 'Σφάλμα φόρτωσης διορθώσεων μαθήματος') : null }
}

export function useMarkCourseUpdatesSeen(userKey = 'guest') {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (courseId) => reportsApi.markCourseUpdatesSeen(courseId),
    onSuccess: (data, courseId) => {
      qc.setQueryData(qk.reports.courseUpdates(courseId, userKey), (prev) => {
        if (!prev) return prev
        return {
          ...prev,
          unseenCount: 0,
          lastSeenAt: data?.lastSeenAt ?? new Date().toISOString(),
          items: (prev.items ?? []).map((item) => ({ ...item, unread: false })),
        }
      })
    },
  })
}

export function useReportCounts({ enabled = true } = {}) {
  const q = useQuery({
    queryKey: qk.reports.count(),
    queryFn: reportsApi.count,
    enabled,
    staleTime: REPORTS_STALE_MS,
  })
  return {
    ...q,
    counts: q.data ?? null,
    error: q.error ? toMessage(q.error, 'Σφάλμα φόρτωσης μετρητών αναφορών') : null,
  }
}

function invalidateOnConflict(qc) {
  return (err) => {
    if (err?.response?.status === 409) {
      qc.invalidateQueries({ queryKey: qk.reports.all })
    }
  }
}

export function useClaimReport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (reportId) => reportsApi.claim(reportId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.reports.all })
    },
    onError: invalidateOnConflict(qc),
  })
}

export function useReleaseReport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (reportId) => reportsApi.release(reportId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.reports.all })
    },
    onError: invalidateOnConflict(qc),
  })
}

export function useResolveReport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ reportId, payload }) => reportsApi.resolve(reportId, payload),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: qk.reports.all })
      if (variables?.payload?.status === 'RESOLVED') {
        qc.invalidateQueries({ queryKey: qk.community.all })
      }
    },
    onError: invalidateOnConflict(qc),
  })
}
