// All server-state access for the app: one useQuery/useMutation hook per concern.
// Replaces the hand-rolled coursesStore cache + per-page useEffect fetching.
//
// Conventions used throughout:
// - `isPending` -> first load, show skeletons.
// - `isFetching` -> any in-flight fetch (including a silent background refetch),
//   which is what powers the old "retry without skeleton flash" behaviour.
// - Errors are mapped to a plain Greek string via toMessage so ErrorState and
//   the toast store keep working unchanged.
import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { coursesApi, questionsApi, quizzesApi, attemptsApi, authApi, auditApi, crashApi, inviteCodesApi, usersApi, courseProgressApi, leaderboardApi, communityApi, setAccessToken } from '../lib/api'
import { qk, toMessage } from '../lib/queryClient'

/* ------------------------------------------------------------------ courses */

// Full course catalogue. Shared by /courses, /admin, /courses/:id/start.
export function useCourses(fallbackError = 'Σφάλμα φόρτωσης') {
  const q = useQuery({
    queryKey: qk.courses.list(),
    queryFn: coursesApi.list,
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}

// Module-level (stable reference) so TanStack can memoize the transform.
// An inline arrow here would re-run select on every render and hand back a new
// Set each time, invalidating every downstream useMemo that depends on it.
const toIdSet = (data) => new Set(data.map((c) => c.id))

// Ids of courses that actually have questions — drives the "has content" badge
// and the disabled state on course cards. Non-critical: failures stay silent,
// exactly like the old store's swallowed catch.
export function useCoursesWithContent() {
  return useQuery({
    queryKey: qk.courses.withContent(),
    queryFn: coursesApi.listWithContent,
    select: toIdSet,
  })
}

// Convenience: a single course out of the cached list, without a dedicated
// endpoint. Returns null while the list is still loading.
export function useCourse(courseId, fallbackError) {
  const { data, error, isPending, isFetching, refetch } = useCourses(fallbackError)
  const course = data?.find((c) => String(c.id) === String(courseId)) || null
  return { course, error, isPending, isFetching, refetch }
}

/* ---------------------------------------------------------------- questions */

// Per-course quiz settings (totalQuestionCount, setQuestionCount, defaultTimerMinutes).
// Optional examType filters totalQuestionCount to 'EXAM' or 'MIDTERM'.
export function useCourseSettings(courseId, fallbackError = 'Σφάλμα φόρτωσης', examType = null) {
  const q = useQuery({
    queryKey: qk.questions.settings(courseId, examType),
    queryFn: () => questionsApi.settingsInfo(courseId, examType),
    enabled: courseId != null,
  })
  return { ...q, settings: q.data ?? null, error: q.error ? toMessage(q.error, fallbackError) : null }
}

// Admin question list for one course.
export function useCourseQuestions(courseId, fallbackError = 'Σφάλμα φόρτωσης') {
  const q = useQuery({
    queryKey: qk.questions.byCourse(courseId),
    queryFn: () => questionsApi.listByCourse(courseId),
    enabled: courseId != null,
  })
  return { ...q, questions: q.data ?? [], error: q.error ? toMessage(q.error, fallbackError) : null }
}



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

/*  writes */

// Central invalidation helper. Every question write touches three things:
//   1. the admin question list for that course
//   2. settingsInfo (totalQuestionCount changes -> set count / sandbox max)
//   3. the with-content id set (a course can gain or lose its first/last question)
// Getting (2) and (3) right by hand was the bug-prone part of the old store.
function useInvalidateCourseContent() {
  const qc = useQueryClient()
  return (courseId) => {
    qc.invalidateQueries({ queryKey: qk.questions.byCourse(courseId) })
    qc.invalidateQueries({ queryKey: qk.questions.settings(courseId) })
    qc.invalidateQueries({ queryKey: qk.quizzes.byCourse(courseId) })
    qc.invalidateQueries({ queryKey: qk.courses.withContent() })
    qc.invalidateQueries({ queryKey: qk.courses.countWithContent() })
  }
}

// Create a question, then (optionally) attach its image.
// The image is a second request by design: the filename needs the new question id.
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

// Update a question and reconcile its image: upload a newly picked file, or
// delete the existing one if the user cleared it.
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

// Soft-delete (PATCH toggles isActive server-side).
// Bulk import. Same invalidation as create: the list, settingsInfo and the
// with-content set all shift when a course gains questions.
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

/* -------------------------------------------------------------------- auth */

// Registration. Hits POST /users, which already exists — no dependency on the
// session work. The server decides the role from the helper code, so the payload
// deliberately has no `role` field.
//
// Nothing is invalidated on success: registering does not log you in, so there is
// no cached user to refresh. That changes when useLogin lands.
export function useRegister() {
  return useMutation({
    mutationFn: authApi.register,
  })
}

// The logged-in user, or null. This is the single source of truth for "who am I" —
// no store keeps a second copy.
//
// A 401 here is the normal state for most visitors, not an error: everything in
// the app works logged out. So it must never retry, never block rendering, and
// never be treated as a failure worth showing.
export function useMe() {
  const q = useQuery({
    queryKey: qk.auth.me(),
    queryFn: authApi.me,
    retry: false,
    staleTime: Infinity, // only login and logout change it
  })
  return {
    user: q.data ?? null,
    isLoading: Boolean(q.isPending || q.isLoading),
    isPending: Boolean(q.isPending),
    isFetching: Boolean(q.isFetching),
    isLoggedIn: q.data != null,
  }
}

// On success the server has set the session cookie; invalidating `me` makes every
// consumer re-read it and the whole UI flips to the logged-in state at once.
export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (res) => {
      // res is AuthResponseDto { accessToken, tokenType, expiresIn, user }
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
    // Runs on success and on failure alike: if logout errored we still want the
    // client to forget the user rather than show a session that may be gone.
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
      // Name and Discord show on public profiles and Community cards too.
      qc.invalidateQueries({ queryKey: qk.community.all })
    },
  })
}

export function useUpdatePassword() {
  return useMutation({
    mutationFn: (payload) => authApi.updatePassword(payload),
  })
}

// Course settings (set size + default timer). Writes the fresh course straight
// into the cached list so the header updates without a refetch, then invalidates
// settingsInfo because setQuestionCount is derived from it.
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

/* ------------------------------------------------------------------ audit */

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

/* ------------------------------------------------------------------ crash */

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

/* ------------------------------------------------------------------ invite-codes */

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

/* ------------------------------------------------------------------ users */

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
    },
  })
}

export function useToggleUserStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, active }) => usersApi.toggleStatus(userId, active),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.users.all })
    },
  })
}

/* ----------------------------------------------------------- course-progress */

export function useCourseProgressList() {
  const { user } = useMe()
  const q = useQuery({
    queryKey: qk.courseProgress.list(),
    queryFn: courseProgressApi.getAll,
    enabled: !!user,
  })

  const rawList = q.data
  const progressMap = useMemo(() => {
    const map = {}
    if (!rawList) return map
    for (const item of rawList) {
      if (item && item.courseId != null) {
        map[item.courseId] = item
      }
    }
    return map
  }, [rawList])

  return {
    ...q,
    progressList: rawList ?? [],
    progressMap,
  }
}

export function useCourseProgress(courseId) {
  const { user } = useMe()
  const q = useQuery({
    queryKey: qk.courseProgress.byCourse(courseId),
    queryFn: () => courseProgressApi.getByCourse(courseId),
    enabled: !!user && courseId != null,
  })
  return {
    ...q,
    progress: q.data ?? null,
  }
}

export function useToggleFavoriteCourse() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (courseId) => courseProgressApi.toggleFavorite(courseId),
    onMutate: async (courseId) => {
      await qc.cancelQueries({ queryKey: qk.courseProgress.list() })
      if (courseId) {
        await qc.cancelQueries({ queryKey: qk.courseProgress.byCourse(courseId) })
      }
      const prevList = qc.getQueryData(qk.courseProgress.list()) || []
      const prevCourse = courseId ? qc.getQueryData(qk.courseProgress.byCourse(courseId)) : null

      const exists = prevList.some((p) => String(p.courseId) === String(courseId))
      let updatedList
      if (exists) {
        updatedList = prevList.map((p) =>
          String(p.courseId) === String(courseId)
            ? { ...p, isFavorite: !p.isFavorite, isPassed: p.isFavorite ? p.isPassed : false }
            : p
        )
      } else {
        updatedList = [...prevList, { id: null, courseId: Number(courseId), isFavorite: true, isPassed: false }]
      }
      qc.setQueryData(qk.courseProgress.list(), updatedList)

      if (courseId && prevCourse) {
        qc.setQueryData(qk.courseProgress.byCourse(courseId), {
          ...prevCourse,
          isFavorite: !prevCourse.isFavorite,
          isPassed: prevCourse.isFavorite ? prevCourse.isPassed : false,
        })
      }

      return { prevList, prevCourse }
    },
    onSuccess: (data, courseId) => {
      if (data) {
        qc.setQueryData(qk.courseProgress.list(), (prev = []) => {
          const exists = prev.some((p) => String(p.courseId) === String(data.courseId))
          if (exists) {
            return prev.map((p) => (String(p.courseId) === String(data.courseId) ? data : p))
          }
          return [...prev, data]
        })
        qc.setQueryData(qk.courseProgress.byCourse(courseId), data)
      }
    },
    onError: (err, courseId, context) => {
      if (context?.prevList) {
        qc.setQueryData(qk.courseProgress.list(), context.prevList)
      }
      if (courseId && context?.prevCourse) {
        qc.setQueryData(qk.courseProgress.byCourse(courseId), context.prevCourse)
      }
    },
    onSettled: (data, err, courseId) => {
      qc.invalidateQueries({ queryKey: qk.courseProgress.list() })
      if (courseId) {
        qc.invalidateQueries({ queryKey: qk.courseProgress.byCourse(courseId) })
      }
    },
  })
}

export function useTogglePassedCourse() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (courseId) => courseProgressApi.togglePassed(courseId),
    onMutate: async (courseId) => {
      await qc.cancelQueries({ queryKey: qk.courseProgress.list() })
      if (courseId) {
        await qc.cancelQueries({ queryKey: qk.courseProgress.byCourse(courseId) })
      }
      const prevList = qc.getQueryData(qk.courseProgress.list()) || []
      const prevCourse = courseId ? qc.getQueryData(qk.courseProgress.byCourse(courseId)) : null

      const exists = prevList.some((p) => String(p.courseId) === String(courseId))
      let updatedList
      if (exists) {
        updatedList = prevList.map((p) =>
          String(p.courseId) === String(courseId)
            ? { ...p, isPassed: !p.isPassed, isFavorite: p.isPassed ? p.isFavorite : false }
            : p
        )
      } else {
        updatedList = [...prevList, { id: null, courseId: Number(courseId), isFavorite: false, isPassed: true }]
      }
      qc.setQueryData(qk.courseProgress.list(), updatedList)

      if (courseId && prevCourse) {
        qc.setQueryData(qk.courseProgress.byCourse(courseId), {
          ...prevCourse,
          isPassed: !prevCourse.isPassed,
          isFavorite: prevCourse.isPassed ? prevCourse.isFavorite : false,
        })
      }

      return { prevList, prevCourse }
    },
    onSuccess: (data, courseId) => {
      if (data) {
        qc.setQueryData(qk.courseProgress.list(), (prev = []) => {
          const exists = prev.some((p) => String(p.courseId) === String(data.courseId))
          if (exists) {
            return prev.map((p) => (String(p.courseId) === String(data.courseId) ? data : p))
          }
          return [...prev, data]
        })
        qc.setQueryData(qk.courseProgress.byCourse(courseId), data)
      }
    },
    onError: (err, courseId, context) => {
      if (context?.prevList) {
        qc.setQueryData(qk.courseProgress.list(), context.prevList)
      }
      if (courseId && context?.prevCourse) {
        qc.setQueryData(qk.courseProgress.byCourse(courseId), context.prevCourse)
      }
    },
    onSettled: (data, err, courseId) => {
      qc.invalidateQueries({ queryKey: qk.courseProgress.list() })
      if (courseId) {
        qc.invalidateQueries({ queryKey: qk.courseProgress.byCourse(courseId) })
      }
    },
  })
}

export function useUpdateCourseProgress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ courseId, payload }) => courseProgressApi.update(courseId, payload),
    onSuccess: (updated, { courseId }) => {
      qc.setQueryData(qk.courseProgress.list(), (prev) => {
        if (!prev) return [updated]
        const exists = prev.some((p) => String(p.courseId) === String(courseId))
        return exists ? prev.map((p) => (String(p.courseId) === String(courseId) ? updated : p)) : [...prev, updated]
      })
      qc.invalidateQueries({ queryKey: qk.courseProgress.list() })
      qc.invalidateQueries({ queryKey: qk.courseProgress.byCourse(courseId) })
    },
  })
}

/* ---------------------------------------------------------------- leaderboard */

export function useLeaderboardUsersAvg(fallbackError = 'Σφάλμα φόρτωσης κατάταξης χρηστών') {
  const q = useQuery({
    queryKey: qk.leaderboard.usersAvg(),
    queryFn: leaderboardApi.getUsersAvg,
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useLeaderboardByCourse(courseId, fallbackError = 'Σφάλμα φόρτωσης κατάταξης μαθήματος') {
  const q = useQuery({
    queryKey: qk.leaderboard.byCourse(courseId),
    queryFn: () => leaderboardApi.getByCourse(courseId),
    enabled: Boolean(courseId),
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useLeaderboardPopularCourses(fallbackError = 'Σφάλμα φόρτωσης δημοφιλών μαθημάτων') {
  const q = useQuery({
    queryKey: qk.leaderboard.popularCourses(),
    queryFn: leaderboardApi.getPopularCourses,
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useLeaderboardCoursesAvg(fallbackError = 'Σφάλμα φόρτωσης βαθμολογίας μαθημάτων') {
  const q = useQuery({
    queryKey: qk.leaderboard.coursesAvg(),
    queryFn: leaderboardApi.getCoursesAvg,
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useLeaderboardHelpersTotalQuestions(fallbackError = 'Σφάλμα φόρτωσης στατιστικών helpers') {
  const q = useQuery({
    queryKey: qk.leaderboard.helpersTotalQuestions(),
    queryFn: leaderboardApi.getHelpersTotalQuestions,
  })
  return { ...q, error: q.error ? toMessage(q.error, fallbackError) : null }
}

/* ---------------------------------------------------------------- community */

const isNotFound = (err) => err?.response?.status === 404

// Public profile by username. One cache entry per user (app default staleTime,
// 5 min), shared by the preview modal, /profile/:username, /profile and
// /achievements, so moving between them doesn't refetch. `notFound` is split out of `error` so the page can
// show "no such user" instead of a retry card; a 404 is never retried.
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

// One page of the Community directory. Keeps the previous page on screen while
// the next loads, so typing in the search box doesn't flash skeletons.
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

/* ----------------------------------------------------------- quizzes v2 */

export function useCourseQuizzes(courseId, fallbackError = 'Σφάλμα φόρτωσης σετ κουίζ') {
  const q = useQuery({
    queryKey: qk.quizzes.byCourse(courseId),
    queryFn: () => quizzesApi.listByCourse(courseId),
    enabled: courseId != null,
  })
  return { ...q, quizzes: q.data ?? [], error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useQuizDetail(quizId, fallbackError = 'Σφάλμα φόρτωσης σετ') {
  const q = useQuery({
    queryKey: qk.quizzes.detail(quizId),
    queryFn: () => quizzesApi.get(quizId),
    enabled: Boolean(quizId),
  })
  return { ...q, quiz: q.data ?? null, error: q.error ? toMessage(q.error, fallbackError) : null }
}

export function useCreateQuiz(courseId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload) => quizzesApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.quizzes.byCourse(courseId) })
    },
  })
}

export function useReplaceQuiz(courseId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ quizId, payload }) => quizzesApi.replace(quizId, payload),
    onSuccess: (_, { quizId }) => {
      qc.invalidateQueries({ queryKey: qk.quizzes.byCourse(courseId) })
      qc.removeQueries({ queryKey: qk.quizzes.detail(quizId) })
    },
  })
}

export function useDeleteQuiz(courseId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (quizId) => quizzesApi.remove(quizId),
    onSuccess: (_, quizId) => {
      qc.invalidateQueries({ queryKey: qk.quizzes.byCourse(courseId) })
      qc.removeQueries({ queryKey: qk.quizzes.detail(quizId) })
    },
  })
}

export function useGenerateQuizzes(courseId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (examType) => quizzesApi.generate(courseId, examType),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.quizzes.byCourse(courseId) })
    },
  })
}

/* ----------------------------------------------------------- attempts v2 */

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

export function useSubmitAttempt() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ attemptId, answers }) => attemptsApi.submit(attemptId, answers),
    onSuccess: (detail) => {
      if (detail?.attempt?.attemptId) {
        qc.setQueryData(qk.attempts.detail(detail.attempt.attemptId), detail)
      }
      qc.invalidateQueries({ queryKey: qk.attempts.all })
      qc.invalidateQueries({ queryKey: qk.community.all })
    },
  })
}
