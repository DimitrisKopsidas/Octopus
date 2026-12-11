// Auth & current-user TanStack Query hooks.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { authApi, setAccessToken } from '../../lib/api'
import { qk } from '../../lib/queryClient'

export function useRegister() {
  return useMutation({
    mutationFn: authApi.register,
  })
}

// Single source of truth for "who am I" — no store keeps a second copy.
export function useMe() {
  const q = useQuery({
    queryKey: qk.auth.me(),
    queryFn: authApi.me,
    retry: false,
    staleTime: Infinity,
  })
  return {
    user: q.data ?? null,
    isLoading: Boolean(q.isPending || q.isLoading),
    isPending: Boolean(q.isPending),
    isFetching: Boolean(q.isFetching),
    isLoggedIn: q.data != null,
  }
}

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (res) => {
      setAccessToken(res.accessToken)
      qc.setQueryData(qk.auth.me(), res.user)
      qc.invalidateQueries({ queryKey: qk.courseProgress.all })
    },
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      setAccessToken(null)
      qc.setQueryData(qk.auth.me(), null)
      qc.invalidateQueries({ queryKey: qk.auth.me() })
      qc.setQueryData(qk.courseProgress.list(), [])
      qc.invalidateQueries({ queryKey: qk.courseProgress.all })
      qc.removeQueries({ queryKey: qk.attempts.all })
    },
  })
}

export function useUpdateMe() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload) => authApi.updateMe(payload),
    onSuccess: (updatedUser) => {
      qc.setQueryData(qk.auth.me(), updatedUser)
      qc.invalidateQueries({ queryKey: qk.community.all })
      qc.invalidateQueries({ queryKey: qk.leaderboard.all })
    },
  })
}

export function useUpdatePassword() {
  return useMutation({
    mutationFn: (payload) => authApi.updatePassword(payload),
  })
}
