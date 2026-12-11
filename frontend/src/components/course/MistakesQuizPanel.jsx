// Mistakes quiz panel (step 4): practice wrong never-solved questions, per category or all combined.
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Info } from 'lucide-react'
import ExamTypeToggle from './ExamTypeToggle'
import TimerPicker from './TimerPicker'
import { mistakesCountForExamType } from '../../lib/attemptLabels'
import t from '../../content/courseStart.json'

function MistakesQuizPanel({
  isLoggedIn,
  loading,
  error,
  counts,
  hasMidterm,
  scope,
  onScopeChange,
  durationSeconds,
  setDurationSeconds,
  timerOptions,
  starting,
  onStart,
  onRetry,
  onGoToQuizzes,
}) {
  const showScopeToggle = hasMidterm || (counts?.midtermCount ?? 0) > 0
  const effectiveScope = showScopeToggle ? scope : 'EXAM'
  const totalCount = counts?.totalCount ?? 0
  const scopeCount = mistakesCountForExamType(counts, effectiveScope) ?? 0
  const allEmpty = isLoggedIn && !loading && !error && totalCount === 0

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
      <header className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 rounded-t-xl flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-slate-200 text-sm">{t.mistakes.title}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.mistakes.subtitle}</p>
        </div>
        <ExplanationBubble />
      </header>

      <div className="px-6 py-6">
        {!isLoggedIn && !loading && (
          <EmptyState
            emoji="🔒"
            title={t.mistakes.loginTitle}
            body={t.mistakes.loginHint}
            action={
              <Link
                to="/login"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-sm transition-colors"
              >
                {t.mistakes.loginButton}
              </Link>
            }
          />
        )}

        {loading && (
          <div className="space-y-3" aria-busy="true">
            <div className="h-10 w-24 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
            <div className="h-10 w-full rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
          </div>
        )}

        {isLoggedIn && !loading && error && (
          <div className="text-center">
            <p className="text-sm text-rose-600 dark:text-rose-400 mb-4">{t.mistakes.error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold shadow-sm transition-colors cursor-pointer bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200"
            >
              {t.mistakes.retry}
            </button>
          </div>
        )}

        {allEmpty && (
          <EmptyState
            emoji="🎉"
            title={t.mistakes.emptyTitle}
            body={t.mistakes.emptyBody}
            action={
              <button
                type="button"
                onClick={onGoToQuizzes}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-sm transition-colors cursor-pointer"
              >
                {t.mistakes.emptyCta}
              </button>
            }
          />
        )}

        {isLoggedIn && !loading && !error && !allEmpty && (
          <div className="space-y-5">
            {showScopeToggle && (
              <section>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                  Πεδίο εξάσκησης
                </label>
                <ExamTypeToggle
                  value={scope}
                  onChange={onScopeChange}
                  includeAll
                  counts={counts}
                />
              </section>
            )}

            <div>
              <p className={`text-4xl font-bold tabular-nums leading-none ${
                scopeCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}>
                {scopeCount}
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-2">
                {scopeCount === 1 ? 'ερώτηση προς διόρθωση' : t.mistakes.remainingLabel}
              </p>
            </div>

            {scopeCount === 0 ? (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 font-medium">
                {t.mistakes.emptyScopeMessage}
              </div>
            ) : (
              <>
                <TimerPicker
                  durationSeconds={durationSeconds}
                  setDurationSeconds={setDurationSeconds}
                  timerOptions={timerOptions}
                />
                <button
                  type="button"
                  onClick={onStart}
                  disabled={starting}
                  className="w-full py-2.5 rounded-lg text-sm font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed bg-brand-600 hover:bg-brand-700 text-white"
                >
                  {starting ? t.mistakes.loading : `${t.mistakes.start} (${scopeCount})`}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function EmptyState({ emoji, title, body, action }) {
  return (
    <div className="text-center py-4">
      <div className="w-16 h-16 rounded-2xl bg-brand-50 dark:bg-brand-950/60 border border-brand-200 dark:border-brand-900/60 flex items-center justify-center text-3xl mx-auto mb-4 shadow-sm">
        {emoji}
      </div>
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1.5">{title}</h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md mx-auto mb-5">{body}</p>
      {action}
    </div>
  )
}

// Info button that toggles a speech bubble. Closes on outside click and Escape.
function ExplanationBubble() {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef(null)
  const bubbleId = useId()

  useEffect(() => {
    if (!open) return
    function onPointerDown(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false)
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={wrapperRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t.mistakes.infoLabel}
        aria-expanded={open}
        aria-controls={bubbleId}
        title={t.mistakes.infoLabel}
        className={`p-1 rounded-full transition-colors cursor-pointer ${
          open
            ? 'text-brand-700 dark:text-brand-300 bg-brand-100 dark:bg-brand-900/60'
            : 'text-brand-500 hover:text-brand-700 dark:hover:text-brand-300 hover:bg-brand-100 dark:hover:bg-brand-900/60'
        }`}
      >
        <Info className="w-5 h-5" />
      </button>

      {open && (
        <div
          id={bubbleId}
          role="region"
          aria-labelledby={`${bubbleId}-title`}
          className="absolute right-0 top-full mt-2 z-20 w-80 max-w-[calc(100vw-3rem)] rounded-lg border border-brand-200 dark:border-brand-800 bg-white dark:bg-slate-900 shadow-xl p-4 animate-fade-up"
        >
          <span
            aria-hidden="true"
            className="absolute -top-1.5 right-3 w-3 h-3 rotate-45 bg-white dark:bg-slate-900 border-l border-t border-brand-200 dark:border-brand-800"
          />
          <p id={`${bubbleId}-title`} className="font-semibold text-brand-900 dark:text-brand-300 text-sm mb-2">
            {t.mistakes.bubbleTitle}
          </p>
          <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed list-disc pl-4">
            {t.mistakes.bubblePoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default MistakesQuizPanel
