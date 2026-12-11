// Leaderboard & Analytics page. Route: /leaderboard
import { useSearchParams } from 'react-router-dom'
import {
  Trophy,
  Award,
  TrendingUp,
  Flame,
} from 'lucide-react'
import LeaderboardTabContent from '../components/leaderboard/LeaderboardTabContent'
import LeaderboardLocked from '../components/leaderboard/LeaderboardLocked'
import { LEADERBOARD_ENABLED } from '../lib/features'
import t from '../content/leaderboard.json'

const TAB_ICONS = {
  users: Trophy,
  popularCourses: Flame,
  coursesAvg: TrendingUp,
  helpers: Award,
}

// While locked, the board below never mounts, so none of its queries run.
function Leaderboard() {
  return LEADERBOARD_ENABLED ? <LeaderboardBoard /> : <LeaderboardLocked />
}

function LeaderboardBoard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const activeTab = requestedTab && Object.hasOwn(TAB_ICONS, requestedTab) ? requestedTab : 'users'
  const ActiveTabIcon = TAB_ICONS[activeTab] || Trophy

  const handleTabSelect = (key) => {
    setSearchParams(key === 'users' ? {} : { tab: key }, { replace: true })
  }

  return (
    <div className="max-w-5xl mx-auto py-8 sm:py-10 px-4 sm:px-6 space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="hidden sm:flex w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-amber-500 items-center justify-center shrink-0 shadow-sm">
          <Trophy className="w-6 h-6" />
        </div>
        <div className="space-y-1.5 text-center sm:text-left flex-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            {t.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            {t.subtitle}
          </p>
        </div>
      </div>

      {/* Tabs + Active Tab Context */}
      <section aria-label="Κατηγορίες κατάταξης" className="space-y-3">
        <div
          role="tablist"
          aria-label="Κατηγορίες κατάταξης"
          className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-inner"
        >
          {Object.entries(t.tabs).map(([key, label]) => {
            const Icon = TAB_ICONS[key] || Trophy
            const isActive = activeTab === key

            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabSelect(key)}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-md shadow-brand-600/20 dark:bg-brand-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-white/80 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            )
          })}
        </div>

        <div
          key={activeTab}
          className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800/80 text-xs sm:text-sm text-slate-600 dark:text-slate-400 animate-fadeIn"
        >
          <ActiveTabIcon className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
          <span>{t.tabDescriptions[activeTab]}</span>
        </div>
      </section>

      {/* Content */}
      <LeaderboardTabContent activeTab={activeTab} />
    </div>
  )
}

export default Leaderboard
