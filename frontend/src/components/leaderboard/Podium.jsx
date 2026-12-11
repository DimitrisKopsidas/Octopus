import { Trophy, Medal, Sparkles } from 'lucide-react'
import UserAvatar from '../user/UserAvatar'
import UserLink from '../user/UserLink'
import { formatValue } from './leaderboardUtils'
import t from '../../content/leaderboard.json'

function PodiumSlot({ item, rank, tab, delayMs = 0, className = '' }) {
  const isFirst = rank === 1
  const isSecond = rank === 2

  const cardTone = isFirst
    ? 'bg-gradient-to-t from-amber-200/80 to-amber-100 dark:from-amber-950/70 dark:to-amber-900/40 border-amber-400 dark:border-amber-500 h-24 sm:h-28 shadow-sm'
    : isSecond
      ? 'bg-gradient-to-t from-slate-200/90 to-slate-100 dark:from-slate-800 dark:to-slate-900/60 border-slate-300 dark:border-slate-600 h-16 sm:h-20'
      : 'bg-gradient-to-t from-amber-100/70 to-slate-100 dark:from-amber-950/40 dark:to-slate-900/40 border-amber-700/40 h-12 sm:h-14'

  const label = isFirst ? t.podium.gold : isSecond ? t.podium.silver : t.podium.bronze
  const labelTone = isFirst
    ? 'text-amber-600 dark:text-amber-400'
    : isSecond
      ? 'text-slate-500 dark:text-slate-400'
      : 'text-amber-800 dark:text-amber-500'

  const badgeTone = isFirst
    ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-400 dark:border-amber-500 text-amber-500 shadow-lg shadow-amber-500/20'
    : isSecond
      ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-500 shadow-md'
      : 'bg-amber-900/10 dark:bg-amber-950/40 border-amber-700/40 text-amber-700 dark:text-amber-500 shadow-md'

  return (
    <div
      className={`flex flex-col items-center text-center min-w-0 animate-podium-rise transition-transform duration-300 hover:-translate-y-1 ${className}`}
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <div className="relative mb-2">
        {isFirst && <Sparkles className="w-5 h-5 text-amber-500 absolute -top-2 -right-2 animate-bounce z-10" />}
        {item.username ? (
          <div className="relative">
            <UserAvatar
              name={item.name}
              username={item.username}
              role={item.role}
              size={isFirst ? 'lg' : 'md'}
              className={isFirst ? 'ring-2 ring-amber-400 dark:ring-amber-500' : ''}
            />
            <span
              className={`absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-lg border flex items-center justify-center ${badgeTone}`}
              aria-hidden="true"
            >
              {isFirst ? <Trophy className="w-3.5 h-3.5" /> : <Medal className="w-3.5 h-3.5" />}
            </span>
          </div>
        ) : (
          <div
            className={`${isFirst ? 'w-16 h-16 sm:w-18 sm:h-18' : 'w-12 h-12 sm:w-14 sm:h-14'} rounded-2xl border-2 flex items-center justify-center ${badgeTone}`}
          >
            {isFirst ? <Trophy className="w-8 h-8 sm:w-9 sm:h-9" /> : <Medal className="w-6 h-6 sm:w-7 sm:h-7" />}
          </div>
        )}
      </div>

      <span className={`text-[11px] font-bold uppercase tracking-wider mb-0.5 ${labelTone}`}>
        {label}
      </span>

      <div className="max-w-full px-1">
        <UserLink
          username={item.username}
          showUnderline={false}
          className={`block max-w-full ${isFirst ? 'text-sm sm:text-base font-bold text-slate-900 dark:text-white' : 'text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200'} truncate`}
        >
          {item.name || 'Ανώνυμος'}
        </UserLink>
      </div>

      <span className={`${isFirst ? 'text-sm sm:text-base font-extrabold text-amber-600 dark:text-amber-400' : 'text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400'} tabular-nums mt-0.5`}>
        {formatValue(tab, item.value)}
      </span>

      <div
        className={`w-full rounded-t-xl mt-3 border-t-2 flex items-center justify-center animate-pedestal-grow ${cardTone}`}
        style={{ animationDelay: `${delayMs + 50}ms` }}
      >
        <span className={`text-lg sm:text-xl font-black opacity-30 select-none ${labelTone}`}>
          #{rank}
        </span>
      </div>
    </div>
  )
}

function Podium({ items, tab }) {
  if (!items || items.length === 0) return null

  const first = items[0]
  const second = items.length > 1 ? items[1] : null
  const third = items.length > 2 ? items[2] : null

  if (!second) {
    return (
      <div className="flex justify-center max-w-xs mx-auto pt-4 pb-2">
        <PodiumSlot item={first} rank={1} tab={tab} delayMs={0} className="w-full" />
      </div>
    )
  }

  if (!third) {
    return (
      <div className="grid grid-cols-2 gap-4 max-w-md mx-auto pt-4 pb-2 items-end">
        <PodiumSlot item={second} rank={2} tab={tab} delayMs={40} />
        <PodiumSlot item={first} rank={1} tab={tab} delayMs={0} />
      </div>
    )
  }

  return (
    <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-2xl mx-auto pt-4 pb-2 items-end">
      <PodiumSlot item={second} rank={2} tab={tab} delayMs={45} className="order-1" />
      <PodiumSlot item={first} rank={1} tab={tab} delayMs={0} className="order-2" />
      <PodiumSlot item={third} rank={3} tab={tab} delayMs={90} className="order-3" />
    </div>
  )
}

export default Podium
