import { useState, useMemo, useRef } from 'react'
import {
  useLeaderboardUsersAvg,
  useLeaderboardPopularCourses,
  useLeaderboardCoursesAvg,
  useLeaderboardHelpersTotalQuestions,
  useMe,
} from '../../hooks/queries'
import ErrorState from '../ui/ErrorState'
import Skeleton from '../ui/Skeleton'
import Pagination from '../ui/Pagination'
import Podium from './Podium'
import LeaderboardList from './LeaderboardList'
import LeaderboardUserCard from './LeaderboardUserCard'
import { isCurrentUserRow } from './leaderboardUtils'
import t from '../../content/leaderboard.json'

function LeaderboardTabContent({ activeTab }) {
  const { user, isLoading: meLoading } = useMe()
  const [pageState, setPageState] = useState({ key: activeTab, page: 1 })
  const page = pageState.key === activeTab ? pageState.page : 1
  const setPage = (next) => setPageState({ key: activeTab, page: next })
  const listRef = useRef(null)

  const usersAvgQuery = useLeaderboardUsersAvg(undefined, { enabled: activeTab === 'users' })
  const popularQuery = useLeaderboardPopularCourses(undefined, { enabled: activeTab === 'popularCourses' })
  const coursesAvgQuery = useLeaderboardCoursesAvg(undefined, { enabled: activeTab === 'coursesAvg' })
  const helpersQuery = useLeaderboardHelpersTotalQuestions(undefined, { enabled: activeTab === 'helpers' })

  const currentQuery = useMemo(() => {
    switch (activeTab) {
      case 'users':
        return usersAvgQuery
      case 'popularCourses':
        return popularQuery
      case 'coursesAvg':
        return coursesAvgQuery
      case 'helpers':
        return helpersQuery
      default:
        return usersAvgQuery
    }
  }, [activeTab, usersAvgQuery, popularQuery, coursesAvgQuery, helpersQuery])

  if (currentQuery.isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
      </div>
    )
  }

  if (currentQuery.error) {
    return (
      <ErrorState
        title={t.errorLoad}
        message={currentQuery.error}
        onRetry={() => currentQuery.refetch()}
      />
    )
  }

  const items = currentQuery.data || []
  const PAGE_SIZE = 10
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startIndex = (safePage - 1) * PAGE_SIZE
  const paginatedItems = items.slice(startIndex, startIndex + PAGE_SIZE)

  // Find logged-in user position if in user-oriented tabs
  const isUserTab = activeTab === 'users' || activeTab === 'helpers'
  const currentUserRankIndex = isUserTab && user ? items.findIndex((r) => isCurrentUserRow(r, user, activeTab)) : -1
  const currentUserRank = currentUserRankIndex !== -1 ? currentUserRankIndex + 1 : null
  const currentUserRow = currentUserRankIndex !== -1 ? items[currentUserRankIndex] : null

  // Show podium on user-oriented tabs on page 1
  const showPodium = isUserTab && items.length > 0 && safePage === 1
  const maxValue = items[0]?.value ?? 0
  const viewKey = `${activeTab}-${safePage}`

  const handleGoToPage = (targetPage) => {
    setPage(targetPage)
    listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div ref={listRef} className="space-y-6 scroll-mt-20">
      {/* Login prompt for guests on user-oriented tabs */}
      <LeaderboardUserCard key={activeTab} user={user} loading={meLoading} isUserTab={isUserTab} />

      {showPodium && <Podium key={`podium-${viewKey}`} items={items} tab={activeTab} />}

      <LeaderboardList
        key={`list-${viewKey}`}
        items={paginatedItems}
        tab={activeTab}
        isUserTab={isUserTab}
        maxValue={maxValue}
        startIndex={startIndex}
        currentUserRankIndex={currentUserRankIndex}
        currentUserRow={currentUserRow}
        currentUserRank={currentUserRank}
        pageSize={PAGE_SIZE}
        onGoToPage={handleGoToPage}
      />

      <Pagination
        page={safePage}
        totalPages={totalPages}
        onChange={handleGoToPage}
        prevLabel={t.pagination?.prev || 'Προηγούμενο'}
        nextLabel={t.pagination?.next || 'Επόμενο'}
        pageTemplate={t.pagination?.pageTemplate || 'Σελίδα {current} από {total}'}
      />
    </div>
  )
}

export default LeaderboardTabContent
