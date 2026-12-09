// Per-user course progress (watching & passed) TanStack Query hooks with optimistic updates.
import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { courseProgressApi } from '../../lib/api'
import { qk } from '../../lib/queryClient'
import { useMe } from './auth'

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

// Shared optimistic toggle helper for mutually exclusive course flags (isFavorite / isPassed).
function useToggleCourseFlag(mutationFn, flagKey, otherKey) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn,
    onMutate: async (courseId) => {
      await qc.cancelQueries({ queryKey: qk.courseProgress.list() })
      if (courseId) {
        await qc.cancelQueries({ queryKey: qk.courseProgress.byCourse(courseId) })
      }
      const prevList = qc.getQueryData(qk.courseProgress.list()) || []
      const prevCourse = courseId ? qc.getQueryData(qk.courseProgress.byCourse(courseId)) : null

      const toggleEntry = (p) => ({
        ...p,
        [flagKey]: !p[flagKey],
        [otherKey]: p[flagKey] ? p[otherKey] : false,
      })

      const exists = prevList.some((p) => String(p.courseId) === String(courseId))
      const updatedList = exists
        ? prevList.map((p) => (String(p.courseId) === String(courseId) ? toggleEntry(p) : p))
        : [...prevList, { id: null, courseId: Number(courseId), [flagKey]: true, [otherKey]: false }]

      qc.setQueryData(qk.courseProgress.list(), updatedList)
      if (courseId && prevCourse) {
        qc.setQueryData(qk.courseProgress.byCourse(courseId), toggleEntry(prevCourse))
      }

      return { prevList, prevCourse }
    },
    onSuccess: (data, courseId) => {
      if (!data) return
      qc.setQueryData(qk.courseProgress.list(), (prev = []) => {
        const exists = prev.some((p) => String(p.courseId) === String(data.courseId))
        return exists
          ? prev.map((p) => (String(p.courseId) === String(data.courseId) ? data : p))
          : [...prev, data]
      })
      qc.setQueryData(qk.courseProgress.byCourse(courseId), data)
    },
    onError: (_, courseId, context) => {
      if (context?.prevList) qc.setQueryData(qk.courseProgress.list(), context.prevList)
      if (courseId && context?.prevCourse) {
        qc.setQueryData(qk.courseProgress.byCourse(courseId), context.prevCourse)
      }
    },
    onSettled: (_, __, courseId) => {
      qc.invalidateQueries({ queryKey: qk.courseProgress.list() })
      if (courseId) {
        qc.invalidateQueries({ queryKey: qk.courseProgress.byCourse(courseId) })
      }
    },
  })
}

export function useToggleFavoriteCourse() {
  return useToggleCourseFlag((courseId) => courseProgressApi.toggleFavorite(courseId), 'isFavorite', 'isPassed')
}

export function useTogglePassedCourse() {
  return useToggleCourseFlag((courseId) => courseProgressApi.togglePassed(courseId), 'isPassed', 'isFavorite')
}
