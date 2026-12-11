// Admin control panel TanStack Query hooks: audit logs, crash logs, invite codes, and users.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { auditApi, crashApi, inviteCodesApi, usersApi } from '../../lib/api'
import { qk, toMessage } from '../../lib/queryClient'

export function useAuditLogs(params = {}, fallbackError = 'Σφάλμα φόρτωσης Audit Logs') {
  const q = useQuery({
    queryKey: qk.audit.list(params),
    queryFn: () => auditApi.getLogs(params),
    retry: 1,
  })
  return {
    ...q,
    logs: q.data?.content ?? [],
    page: q.data?.number ?? 0,
    totalPages: q.data?.totalPages ?? 0,
    totalElements: q.data?.totalElements ?? 0,
    error: q.error ? toMessage(q.error, fallbackError) : null,
  }
}

export function useCrashLogs(params = {}, fallbackError = 'Σφάλμα φόρτωσης Crash Logs') {
  const q = useQuery({
    queryKey: qk.crash.list(params),
    queryFn: () => crashApi.getLogs(params),
    retry: 1,
  })
  return {
    ...q,
    logs: q.data?.content ?? [],
    page: q.data?.number ?? 0,
    totalPages: q.data?.totalPages ?? 0,
    totalElements: q.data?.totalElements ?? 0,
    error: q.error ? toMessage(q.error, fallbackError) : null,
  }
}

export function useResolveCrashLog() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, resolved }) => crashApi.markAsResolved(id, resolved),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.crash.all })
    },
  })
}

export function useInviteCodes(params = {}, fallbackError = 'Σφάλμα φόρτωσης Κωδικών Πρόσκλησης') {
  const q = useQuery({
    queryKey: qk.inviteCodes.list(params),
    queryFn: () => inviteCodesApi.getCodes(params),
    retry: 1,
  })
  return {
    ...q,
    codes: q.data?.content ?? [],
    page: q.data?.number ?? 0,
    totalPages: q.data?.totalPages ?? 0,
    totalElements: q.data?.totalElements ?? 0,
    error: q.error ? toMessage(q.error, fallbackError) : null,
  }
}

export function useGenerateInviteCode() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload) => inviteCodesApi.generateCode(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.inviteCodes.all })
    },
  })
}

export function useDeleteInviteCode() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => inviteCodesApi.deleteCode(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.inviteCodes.all })
    },
  })
}

export function useUsersList(params = {}, fallbackError = 'Σφάλμα φόρτωσης λίστας χρηστών') {
  const q = useQuery({
    queryKey: qk.users.list(params),
    queryFn: () => usersApi.getUsers(params),
    retry: 1,
  })
  return {
    ...q,
    users: q.data?.content ?? [],
    page: q.data?.number ?? 0,
    totalPages: q.data?.totalPages ?? 0,
    totalElements: q.data?.totalElements ?? 0,
    error: q.error ? toMessage(q.error, fallbackError) : null,
  }
}

export function useUpdateUserRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, role }) => usersApi.updateRole(userId, role),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.users.all })
      qc.invalidateQueries({ queryKey: qk.leaderboard.all })
    },
  })
}

export function useToggleUserStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, active }) => usersApi.toggleStatus(userId, active),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.users.all })
      qc.invalidateQueries({ queryKey: qk.leaderboard.all })
    },
  })
}
