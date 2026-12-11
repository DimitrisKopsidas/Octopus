// Leaderboard TanStack Query hooks (gated by LEADERBOARD_ENABLED in Leaderboard.jsx).
import { useQuery } from '@tanstack/react-query'
import { leaderboardApi } from '../../lib/api'
import { qk, toMessage } from '../../lib/queryClient'

export function useLeaderboardUsersAvg(
  fallbackError = 'Σφάλμα φόρτωσης κατάταξης χρηστών',
  { enabled = true } = {},
) {
  const q = useQuery({
    queryKey: qk.leaderboard.usersAvg(),
    queryFn: leaderboardApi.getUsersAvg,
    enabled,
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useLeaderboardPopularCourses(
  fallbackError = 'Σφάλμα φόρτωσης δημοφιλών μαθημάτων',
  { enabled = true } = {},
) {
  const q = useQuery({
    queryKey: qk.leaderboard.popularCourses(),
    queryFn: leaderboardApi.getPopularCourses,
    enabled,
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useLeaderboardCoursesAvg(
  fallbackError = 'Σφάλμα φόρτωσης βαθμολογίας μαθημάτων',
  { enabled = true } = {},
) {
  const q = useQuery({
    queryKey: qk.leaderboard.coursesAvg(),
    queryFn: leaderboardApi.getCoursesAvg,
    enabled,
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useLeaderboardHelpersTotalQuestions(
  fallbackError = 'Σφάλμα φόρτωσης στατιστικών helpers',
  { enabled = true } = {},
) {
  const q = useQuery({
    queryKey: qk.leaderboard.helpersTotalQuestions(),
    queryFn: leaderboardApi.getHelpersTotalQuestions,
    enabled,
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}
