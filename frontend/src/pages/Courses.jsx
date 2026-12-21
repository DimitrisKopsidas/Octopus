// Courses listing page: search + semester filter + Show-More pagination. Route: /courses
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useCourses, useCourseProgressList, useMe, useToggleFavoriteCourse, useTogglePassedCourse } from '../hooks/queries'
import { parseSemestersParam, serializeSemestersParam } from '../lib/courseFilterParams'
import CourseCard from '../components/course/CourseCard'
import CourseCardSkeleton from '../components/course/CourseCardSkeleton'
import CoursesFilterModal from '../components/course/CoursesFilterModal'
import ErrorState from '../components/ui/ErrorState'
import t from '../content/courses.json'

// Small inline UI glyphs (stroke, currentColor) — keeps the page free of emoji
// and avoids an icon-library dependency.
function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.2-3.2" />
    </svg>
  )
}

function FilterIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 6h16M7 12h10M10 18h4" />
    </svg>
  )
}

function ChevronDownIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

const VALID_SORT_VALUES = new Set(['default', 'recent', 'oldest', 'name', 'nameDesc', 'semester', 'semesterDesc'])

function Courses() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useMe()
  const { data: courses, error, isPending, refetch: refetchCourses } = useCourses(t.errorLoad)
  const { progressMap, isPending: progressPending } = useCourseProgressList()
  const toggleFavoriteMutation = useToggleFavoriteCourse()
  const togglePassedMutation = useTogglePassedCourse()

  const pendingFavoriteId = toggleFavoriteMutation.isPending ? toggleFavoriteMutation.variables : null
  const pendingPassedId = togglePassedMutation.isPending ? togglePassedMutation.variables : null

  // isPending is true only on the very first load, so a retry refetches in the
  // background with the ErrorState still on screen — no skeleton flash.
  const loading = (isPending || (user && progressPending)) && !error

  const query = searchParams.get('q') ?? ''
  const rawSort = searchParams.get('sort') ?? 'default'
  const sortBy = VALID_SORT_VALUES.has(rawSort) ? rawSort : 'default' // 'default' | 'recent' | 'oldest' | 'name' | 'nameDesc' | 'semester' | 'semesterDesc'
  const semestersParam = searchParams.get('semesters') ?? ''

  // Applied filters (URL-backed so navigating into a course and back preserves them)
  const semesters = useMemo(() => parseSemestersParam(semestersParam), [semestersParam])

  function updateSearchParams(patch) {
    const next = new URLSearchParams(searchParams)
    if (patch.query !== undefined) {
      if (patch.query) next.set('q', patch.query)
      else next.delete('q')
    }
    if (patch.sortBy !== undefined) {
      if (patch.sortBy && patch.sortBy !== 'default') next.set('sort', patch.sortBy)
      else next.delete('sort')
    }
    if (patch.semesters !== undefined) {
      const encoded = serializeSemestersParam(patch.semesters)
      if (encoded) next.set('semesters', encoded)
      else next.delete('semesters')
    }
    setSearchParams(next, { replace: true })
  }

  // Draft filters (modal state)
  const [filterOpen, setFilterOpen] = useState(false)
  const [draftSemesters, setDraftSemesters] = useState([])

  const [extraEmptyCount, setExtraEmptyCount] = useState(0)
  const [prevFilterKey, setPrevFilterKey] = useState('')
  const [showScrollTop, setShowScrollTop] = useState(false)

  const filterKey = `${query}|${semesters.join(',')}|${sortBy}`
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey)
    setExtraEmptyCount(0)
  }

  useEffect(() => {
    let ticking = false
    function onScroll() {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setShowScrollTop(window.scrollY > 400)
          ticking = false
        })
        ticking = true
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  function retry() {
    return refetchCourses()
  }

  const { contentCourses, emptyCourses } = useMemo(() => {
    if (!courses) return { contentCourses: [], emptyCourses: [] }
    const normalize = (s) =>
      s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    const q = normalize(query.trim())

    const getRank = (course) => {
      const isFav = Boolean(progressMap[course.id]?.isFavorite)
      const isPass = Boolean(progressMap[course.id]?.isPassed)
      if (isPass) return isFav ? 2 : 3
      return isFav ? 0 : 1
    }

    const matched = courses
      .filter(c => semesters.length === 0 || semesters.includes(c.semester))
      .filter(c => !q || normalize(c.name).includes(q) || String(c.id).includes(q))
      .sort((a, b) => {
        if (sortBy === 'recent' || sortBy === 'oldest') {
          const dateA = a.lastUpdated ? new Date(a.lastUpdated).getTime() : 0
          const dateB = b.lastUpdated ? new Date(b.lastUpdated).getTime() : 0
          if (dateA !== dateB) return sortBy === 'recent' ? dateB - dateA : dateA - dateB
          return a.name.localeCompare(b.name, 'el')
        }
        if (sortBy === 'name') {
          return a.name.localeCompare(b.name, 'el')
        }
        if (sortBy === 'nameDesc') {
          return b.name.localeCompare(a.name, 'el')
        }
        if (sortBy === 'semester' || sortBy === 'semesterDesc') {
          if (a.semester !== b.semester) return sortBy === 'semester' ? a.semester - b.semester : b.semester - a.semester
          return a.name.localeCompare(b.name, 'el')
        }
        const rankA = getRank(a)
        const rankB = getRank(b)
        if (rankA !== rankB) return rankA - rankB
        if (a.semester !== b.semester) return a.semester - b.semester
        return a.name.localeCompare(b.name, 'el')
      })

    const withContent = []
    const withoutContent = []

    for (const c of matched) {
      if ((c.questionCount || 0) > 0) {
        withContent.push(c)
      } else {
        withoutContent.push(c)
      }
    }

    return { contentCourses: withContent, emptyCourses: withoutContent }
  }, [courses, query, semesters, progressMap, sortBy])

  const initialEmptyCount =
    contentCourses.length > 0
      ? (3 - (contentCourses.length % 3)) % 3
      : Math.min(6, emptyCourses.length)

  const visibleEmptyCount = Math.min(emptyCourses.length, initialEmptyCount + extraEmptyCount)
  const visibleCourses = [
    ...contentCourses,
    ...emptyCourses.slice(0, visibleEmptyCount),
  ]
  const hasMoreEmpty = emptyCourses.length > visibleEmptyCount

  const activeFilterCount = semesters.length > 0 ? 1 : 0
  const draftActiveCount = draftSemesters.length > 0 ? 1 : 0

  function openFilters() {
    setDraftSemesters(semesters)
    setFilterOpen(true)
  }
  function applyFilters() {
    updateSearchParams({ semesters: draftSemesters })
    setFilterOpen(false)
  }
  function resetDraft() {
    setDraftSemesters([])
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-200 mb-2">{t.title}</h1>
        <p className="text-slate-600 dark:text-slate-400">{t.subtitle}</p>
      </div>

      <div className="mb-6 flex flex-wrap sm:flex-nowrap items-stretch gap-2">
        {/* Στο κινητό η αναζήτηση πιάνει όλη τη γραμμή και Φίλτρα/Ταξινόμηση πάνε από κάτω. */}
        <div className="relative basis-full sm:basis-auto sm:flex-1 min-w-0 sm:max-w-md">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none">
            <SearchIcon />
          </span>
          <input
            type="text"
            value={query}
            onChange={e => updateSearchParams({ query: e.target.value })}
            placeholder={t.searchPlaceholder}
            className="w-full pl-10 pr-4 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <button
          type="button"
          onClick={openFilters}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-brand-300 transition-colors"
        >
          <FilterIcon />
          <span>{t.filtersButton}</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-brand-600 text-white text-xs font-semibold">
              {activeFilterCount}
            </span>
          )}
        </button>

        <div className="relative flex-1 sm:flex-none">
          <select
            value={sortBy}
            onChange={(e) => updateSearchParams({ sortBy: e.target.value })}
            className="w-full sm:w-auto h-full appearance-none pl-3 sm:pl-4 pr-8 sm:pr-9 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer transition-colors"
            aria-label="Ταξινόμηση μαθημάτων"
          >
            <option value="default">Προεπιλογή</option>
            <option value="recent">Πιο πρόσφατα</option>
            <option value="oldest">Πιο παλιά</option>
            <option value="name">Α → Ω</option>
            <option value="nameDesc">Ω → Α</option>
            <option value="semester">Εξάμηνο 1 → 9</option>
            <option value="semesterDesc">Εξάμηνο 9 → 1</option>
          </select>
          <div className="pointer-events-none absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500">
            <ChevronDownIcon />
          </div>
        </div>
      </div>

      {loading && (
        <div role="status" aria-label={t.loading} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <CourseCardSkeleton key={i} />)}
        </div>
      )}

      {error && !loading && (
        <ErrorState message={error} onRetry={retry} retryLabel={t.retry} />
      )}

      {!loading && !error && visibleCourses.length === 0 && (
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
          <p className="text-slate-600 dark:text-slate-400">{t.empty}</p>
        </div>
      )}

      {!loading && !error && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleCourses.map(course => {
            const hasContent = (course.questionCount || 0) > 0
            const disabled = !hasContent
            const progress = progressMap[course.id]
            return (
              <CourseCard
                key={course.id}
                course={course}
                hasContent={hasContent}
                disabled={disabled}
                isFavorite={Boolean(progress?.isFavorite)}
                isPassed={Boolean(progress?.isPassed)}
                onToggleFavorite={(id) => toggleFavoriteMutation.mutate(id)}
                onTogglePassed={(id) => togglePassedMutation.mutate(id)}
                isFavoriteLoading={String(pendingFavoriteId) === String(course.id)}
                isPassedLoading={String(pendingPassedId) === String(course.id)}
              />
            )
          })}
        </div>
      )}

      {hasMoreEmpty && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setExtraEmptyCount(prev => prev + 6)}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-semibold hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-white shadow-sm transition-all cursor-pointer group"
          >
            <span>{t.showMore}</span>
            <span aria-hidden="true" className="transition-transform group-hover:translate-y-0.5">
              <ChevronDownIcon />
            </span>
          </button>
        </div>
      )}

      <CoursesFilterModal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        draftSemesters={draftSemesters}
        setDraftSemesters={setDraftSemesters}
        showContentFilter={false}
        onApply={applyFilters}
        onReset={resetDraft}
        resetDisabled={draftActiveCount === 0}
      />

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Πάνω"
          className="fixed bottom-6 right-6 z-50 flex items-center justify-center w-11 h-11 rounded-full bg-brand-600 hover:bg-brand-700 text-white shadow-lg transition-colors"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m18 15-6-6-6 6" />
          </svg>
        </button>
      )}
    </div>
  )
}

export default Courses
