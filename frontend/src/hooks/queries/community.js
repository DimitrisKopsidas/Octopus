// Public profile, community directory, summary & activity feed TanStack Query hooks.
import { useQuery } from '@tanstack/react-query'
import { communityApi } from '../../lib/api'
import { qk, toMessage } from '../../lib/queryClient'

const isNotFound = (err) => err?.response?.status === 404

export function usePublicProfile(username, fallbackError = 'Σφάλμα φόρτωσης προφίλ') {
  const q = useQuery({
    queryKey: qk.community.profile(username),
    queryFn: () => communityApi.getProfile(username),
    enabled: Boolean(username),
    retry: (count, err) => !isNotFound(err) && count < 1,
  })
  const notFound = isNotFound(q.error)
  return {
    ...q,
    notFound,
    error: q.error && !notFound ? toMessage(q.error, fallbackError) : null,
  }
}

export function useCommunityMembers(params, { enabled = true } = {}, fallbackError = 'Σφάλμα φόρτωσης κοινότητας') {
  const q = useQuery({
    queryKey: qk.community.search(params),
    queryFn: () => communityApi.search(params),
    placeholderData: (prev) => prev,
    enabled,
  })
  return {
    ...q,
    members: q.data?.content ?? [],
    totalPages: q.data?.totalPages ?? 0,
    totalElements: q.data?.totalElements ?? 0,
    error: q.error ? toMessage(q.error, fallbackError) : null,
  }
}

export function useCommunitySummary(fallbackError = 'Σφάλμα φόρτωσης στατιστικών') {
  const q = useQuery({
    queryKey: qk.community.summary(),
    queryFn: communityApi.summary,
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useCommunityActivity(limit = 20, fallbackError = 'Σφάλμα φόρτωσης δραστηριότητας') {
  const q = useQuery({
    queryKey: qk.community.activity({ limit }),
    queryFn: () => communityApi.activity({ limit }),
    staleTime: 60 * 1000,
  })
  return { ...q, activities: q.data ?? [], error: q.error ? toMessage(q.error, fallbackError) : null }
}
