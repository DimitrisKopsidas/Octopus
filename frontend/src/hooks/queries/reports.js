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

export function useQuestionReports(params, { enabled = true } = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
  )
  const q = useQuery({
    queryKey: qk.reports.list(cleanParams),
    queryFn: () => reportsApi.list(cleanParams),
    enabled,
    staleTime: REPORTS_STALE_MS,
  })
  return { ...q, error: q.error ? toMessage(q.error, 'Σφάλμα φόρτωσης αναφορών') : null }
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
