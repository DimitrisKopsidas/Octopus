import { Link } from 'react-router-dom'
import { Sparkles, LogIn } from 'lucide-react'
import t from '../../content/leaderboard.json'

function LeaderboardUserCard({ user, loading = false, isUserTab }) {
  if (user || loading || !isUserTab) return null

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-brand-50/80 via-white to-brand-50/40 dark:from-brand-950/40 dark:via-slate-900 dark:to-brand-950/20 border border-brand-200/70 dark:border-brand-800/60 shadow-sm animate-fade-up">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-950/60 border border-brand-200 dark:border-brand-800 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
          <Sparkles className="w-5 h-5 text-brand-600 dark:text-brand-400" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t.authPrompt?.title}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t.authPrompt?.subtitle}
          </p>
        </div>
      </div>
      <Link
        to="/login"
        className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-brand-600 hover:bg-brand-500 text-white shadow-md shadow-brand-600/20 transition-all cursor-pointer shrink-0"
      >
        <LogIn className="w-4 h-4" />
        <span>{t.authPrompt?.button}</span>
      </Link>
    </div>
  )
}

export default LeaderboardUserCard
