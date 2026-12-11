import { BookOpen } from 'lucide-react'
import UserAvatar from '../user/UserAvatar'
import UserLink from '../user/UserLink'
import { computeBarPercent, formatValue } from './leaderboardUtils'
import t from '../../content/leaderboard.json'

function columnLabels(tab) {
  switch (tab) {
    case 'popularCourses':
      return { entity: t.columns.course, metric: t.columns.quizzesCount }
    case 'coursesAvg':
      return { entity: t.columns.course, metric: t.columns.score }
    case 'helpers':
      return { entity: t.columns.helper, metric: t.columns.questionsCount }
    default:
      return { entity: t.columns.user, metric: t.columns.score }
  }
}

function LeaderboardList({
  items,
  tab,
  isUserTab = false,
  maxValue = 0,
  startIndex = 0,
  currentUserRankIndex = -1,
  currentUserRow = null,
  currentUserRank = null,
  pageSize = 10,
  onGoToPage = null,
}) {
  if (!items || items.length === 0) {
    return (
      <div className="text-center py-12 px-4 rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 animate-fade-up">
        <BookOpen className="w-10 h-10 text-slate-400 mx-auto mb-3 opacity-60" />
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {t.empty.noData}
        </p>
      </div>
    )
  }

  const cols = columnLabels(tab)
  const isUserInCurrentSlice =
    currentUserRank != null &&
    currentUserRank >= startIndex + 1 &&
    currentUserRank <= startIndex + items.length

  const showPinnedRow = !isUserInCurrentSlice && currentUserRow && currentUserRank != null

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 shadow-sm backdrop-blur-sm animate-fadeIn">
      {/* Column Header */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-2.5 bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-3.5">
          <span className="w-8 text-center">{t.columns.rank}</span>
          <span>{cols.entity}</span>
        </div>
        <span>{cols.metric}</span>
      </div>

      <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
        {items.map((row, idx) => {
          const absoluteIndex = startIndex + idx
          const rank = absoluteIndex + 1
          const isTop3 = rank <= 3
          const isCurrentUser = currentUserRankIndex !== -1 && absoluteIndex === currentUserRankIndex
          const barWidth = computeBarPercent(tab, row.value, maxValue)
          const rowDelayMs = Math.min(idx, 8) * 30

          return (
            <li
              key={`${row.username || row.name}-${rank}`}
              style={{ animationDelay: `${rowDelayMs}ms` }}
              className={`relative flex items-center justify-between px-4 sm:px-6 py-3.5 transition-colors animate-row-enter ${
                isCurrentUser
                  ? 'bg-brand-50/80 dark:bg-brand-950/40 ring-2 ring-inset ring-brand-500/80 font-semibold'
                  : rank === 1
                    ? 'bg-amber-50/50 dark:bg-amber-950/20'
                    : rank === 2
                      ? 'bg-slate-50/60 dark:bg-slate-800/20'
                      : rank === 3
                        ? 'bg-amber-900/5 dark:bg-amber-950/10'
                        : 'hover:bg-slate-50/50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 pr-4">
                <span
                  className={`w-8 h-8 rounded-xl text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                    rank === 1
                      ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
                      : rank === 2
                        ? 'bg-slate-400 dark:bg-slate-500 text-white'
                        : rank === 3
                          ? 'bg-amber-700/80 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {rank}
                </span>

                {isUserTab && row.username ? (
                  <div className="hidden sm:block shrink-0">
                    <UserAvatar
                      name={row.name}
                      username={row.username}
                      role={row.role}
                      size="sm"
                    />
                  </div>
                ) : !isUserTab ? (
                  <div className="hidden sm:flex w-8 h-8 rounded-lg bg-brand-50 dark:bg-brand-950/50 border border-brand-200/60 dark:border-brand-800/60 text-brand-600 dark:text-brand-400 items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                ) : null}

                <div className="min-w-0 flex items-center gap-2">
                  <UserLink
                    username={row.username}
                    showUnderline={false}
                    className="block max-w-full font-semibold text-sm text-slate-900 dark:text-slate-100 truncate"
                  >
                    {row.name || 'Ανώνυμος'}
                  </UserLink>
                  {isCurrentUser && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-brand-100 dark:bg-brand-900/70 text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-brand-700/60 shrink-0">
                      {t.userRank?.you || 'Εσύ'}
                    </span>
                  )}
                </div>
              </div>

              <div className="shrink-0 flex flex-col items-end gap-1 min-w-[5.5rem]">
                <span
                  className={`font-semibold text-sm sm:text-base tabular-nums ${
                    isTop3
                      ? 'text-brand-600 dark:text-brand-400 font-bold'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {formatValue(tab, row.value)}
                </span>
                <div className="w-20 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
                  <div
                    className={`h-full rounded-full animate-bar-grow ${
                      rank === 1
                        ? 'bg-amber-500'
                        : isCurrentUser
                          ? 'bg-brand-500'
                          : 'bg-brand-500/70 dark:bg-brand-400/70'
                    }`}
                    style={{ width: `${barWidth}%`, animationDelay: `${rowDelayMs + 90}ms` }}
                  />
                </div>
              </div>
            </li>
          )
        })}

        {/* Pinned user row when user is on another page */}
        {showPinnedRow && (
          <>
            <li className="flex items-center justify-center py-2 bg-slate-50/60 dark:bg-slate-950/40 text-slate-300 dark:text-slate-600 select-none">
              <span className="text-xs font-black tracking-[0.35em]">•••</span>
            </li>
            <li
              style={{ animationDelay: `${Math.min(items.length, 8) * 30 + 40}ms` }}
              className="border-t-2 border-brand-200 dark:border-brand-800/80 animate-row-enter"
            >
              <button
                type="button"
                onClick={() => onGoToPage?.(Math.ceil(currentUserRank / pageSize))}
                title={t.pinnedRow?.tooltip || 'Κλικ για μετάβαση στη σελίδα σου'}
                className="w-full text-left flex items-center justify-between px-4 sm:px-6 py-3.5 bg-brand-50/90 dark:bg-brand-950/60 ring-2 ring-inset ring-brand-500/80 font-semibold shadow-inner cursor-pointer hover:bg-brand-100/80 dark:hover:bg-brand-900/70 focus:outline-none focus-visible:ring-brand-600 transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0 pr-4">
                  <span className="w-8 h-8 rounded-xl text-xs font-black flex items-center justify-center shrink-0 bg-brand-600 text-white shadow-sm shadow-brand-600/30 tabular-nums">
                    {currentUserRank}
                  </span>
                  {currentUserRow.username && (
                    <div className="hidden sm:block shrink-0">
                      <UserAvatar
                        name={currentUserRow.name}
                        username={currentUserRow.username}
                        role={currentUserRow.role}
                        size="sm"
                      />
                    </div>
                  )}
                  <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                    {currentUserRow.name || 'Ανώνυμος'}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-brand-200/80 dark:bg-brand-900 text-brand-800 dark:text-brand-300 border border-brand-300 dark:border-brand-700/60 shrink-0">
                    {t.userRank?.you || 'Εσύ'}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-extrabold text-sm sm:text-base text-brand-600 dark:text-brand-400 tabular-nums">
                    {formatValue(tab, currentUserRow.value)}
                  </span>
                  <span className="text-xs font-bold text-brand-600 dark:text-brand-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                    {(t.pinnedRow?.goToPage || 'Σελ. {page} →').replace('{page}', Math.ceil(currentUserRank / pageSize))}
                  </span>
                </div>
              </button>
            </li>
          </>
        )}
      </ul>
    </div>
  )
}

export default LeaderboardList
