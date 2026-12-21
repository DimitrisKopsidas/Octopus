// Single QueryClient for the app + shared query-key factory.
// Imported by main.jsx (provider) and by hooks/queries.js (keys).
import { QueryClient } from '@tanstack/react-query'
import { extractErrorMessage } from './api'

// Defaults tuned for this app's data:
// - Course/question content changes rarely (only an admin writes it), so a 5min
//   staleTime avoids refetching on every navigation while still self-healing.
// - No refetchOnWindowFocus: students leave the tab during a quiz and coming
//   back should not trigger a burst of requests.
// - retry 1: the axios instance already fails fast (8s timeout); one retry
//   covers a flaky connection without making the error state feel slow.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

// Centralised query keys. Always build keys through this object so that
// invalidation stays in sync with the queries that produced the data.
// Hierarchy matters: invalidating ['courses'] also invalidates
// ['courses','withContent'], because TanStack matches keys by prefix.
export const qk = {
  courses: {
    all: ['courses'],
    list: () => ['courses', 'list'],
    withContent: () => ['courses', 'withContent'],
    countWithContent: () => ['courses', 'countWithContent'],
  },
  questions: {
    all: ['questions'],
    byCourse: (courseId) => ['questions', 'byCourse', String(courseId)],
    settings: (courseId, examType = null) =>
      examType
        ? ['questions', 'settings', String(courseId), examType]
        : ['questions', 'settings', String(courseId)],
  },
  quizzes: {
    all: ['quizzes'],
    byCourse: (courseId) => ['quizzes', 'byCourse', String(courseId)],
    detail: (quizId) => ['quizzes', 'detail', String(quizId)],
  },
  attempts: {
    all: ['attempts'],
    list: (params) => ['attempts', 'list', params],
    detail: (attemptId) => ['attempts', 'detail', String(attemptId)],
    count: () => ['attempts', 'count'],
    courseCount: (courseId) => ['attempts', 'count', String(courseId)],
    mistakesCount: (courseId) => ['attempts', 'mistakesCount', String(courseId)],
  },
  auth: {
    // The logged-in user. Login and logout invalidate this key; everything that
    // needs to know "who am I" reads it instead of keeping its own copy.
    me: () => ['auth', 'me'],
  },
  audit: {
    all: ['audit-logs'],
    list: (params) => ['audit-logs', 'list', params],
  },
  crash: {
    all: ['crash-logs'],
    list: (params) => ['crash-logs', 'list', params],
    stats: () => ['crash-logs', 'stats'],
  },
  inviteCodes: {
    all: ['invite-codes'],
    list: (params) => ['invite-codes', 'list', params],
  },
  users: {
    all: ['users'],
    list: (params) => ['users', 'list', params],
    count: () => ['users', 'count'],
    countActive: () => ['users', 'countActive'],
  },
  courseProgress: {
    all: ['course-progress'],
    list: () => ['course-progress', 'list'],
    byCourse: (courseId) => ['course-progress', 'byCourse', String(courseId)],
  },
  leaderboard: {
    all: ['leaderboard'],
    usersAvg: () => ['leaderboard', 'users', 'avg'],
    popularCourses: () => ['leaderboard', 'courses', 'popular'],
    coursesAvg: () => ['leaderboard', 'courses', 'avg'],
    helpersTotalQuestions: () => ['leaderboard', 'helpers', 'total_questions'],
  },
  community: {
    all: ['community'],
    // Lowercased: usernames are unique case-insensitively, so /profile/Nikos and
    // /profile/nikos share one cache entry.
    profile: (username) => ['community', 'profile', String(username).toLowerCase()],
    search: (params) => ['community', 'search', params],
    summary: () => ['community', 'summary'],
    activity: (params) => ['community', 'activity', params],
  },
  reports: {
    all: ['reports'],
    list: (params) => ['reports', 'list', params],
    count: () => ['reports', 'count'],
    mine: (params) => ['reports', 'mine', params],
    myUnreadCount: () => ['reports', 'mine', 'unread-count'],
    publicResolved: (params) => ['reports', 'resolved', params],
    courseUpdates: (courseId, userKey = 'guest') => ['reports', 'course-updates', String(courseId), userKey],
  },
}

// Shared error mapper so every hook surfaces the same Greek message shape the
// old stores produced (ErrorState/toasts expect a plain string).
export const toMessage = (err, fallback) => extractErrorMessage(err, fallback)
