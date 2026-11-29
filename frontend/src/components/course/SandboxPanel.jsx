// Custom test settings (count slider + timer). Used by CourseStart (step 3).
import { useState } from 'react'
import TimerOption from './TimerOption'
import t from '../../content/courseStart.json'

function SandboxPanel({
  max,
  examType,
  onExamTypeChange,
  hasMidterm,
  count,
  setCount,
  durationSeconds,
  setDurationSeconds,
  timerOptions,
  starting,
  canStart,
  onStart,
}) {
  const [customMinutes, setCustomMinutes] = useState('')

  function handlePresetClick(value) {
    setCustomMinutes('')
    setDurationSeconds(value)
  }

  function handleCustomChange(e) {
    const val = e.target.value
    setCustomMinutes(val)
    const parsed = parseInt(val, 10)
    if (!isNaN(parsed) && parsed > 0) {
      setDurationSeconds(Math.min(parsed, 600) * 60)
    } else if (val === '') {
      setDurationSeconds(null)
    }
  }

  const isCustomActive = customMinutes !== '' && timerOptions.every((opt) => opt.value !== durationSeconds)

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      <header className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
        <h2 className="font-semibold text-slate-900 dark:text-slate-200 text-sm">{t.sandbox.title}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.sandbox.subtitle}</p>
      </header>

      <div className="px-6 py-5 space-y-6">
        {hasMidterm && (
          <section>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
              Κατηγορία εξέτασης
            </label>
            <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => onExamTypeChange('EXAM')}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors text-center ${
                  examType === 'EXAM'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                Τελική Εξέταση
              </button>
              <button
                type="button"
                onClick={() => onExamTypeChange('MIDTERM')}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors text-center ${
                  examType === 'MIDTERM'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                Πρόοδος
              </button>
            </div>
          </section>
        )}

        <section>
          <div className="flex items-baseline justify-between mb-3">
            <label htmlFor="count" className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {t.sandbox.countLabel}
            </label>
            <span className="text-2xl font-bold text-brand-600 dark:text-brand-400 tabular-nums">
              {count}
            </span>
          </div>
          <input
            id="count"
            type="range"
            min={1}
            max={max}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="w-full h-2 rounded-lg bg-slate-200 dark:bg-slate-800 appearance-none cursor-pointer accent-brand-600"
          />
          <div className="flex items-center justify-between mt-2 text-xs text-slate-500 dark:text-slate-400">
            <span>1</span>
            <button
              type="button"
              onClick={() => setCount(max)}
              className="text-brand-700 dark:text-brand-400 font-medium hover:text-brand-800 dark:hover:text-brand-300"
            >
              {t.sandbox.allLabelTemplate.replace('{max}', max)}
            </button>
            <span>{max}</span>
          </div>
        </section>

        <section>
          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3 block">
            {t.sandbox.timerLabel}
          </label>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {timerOptions.map((opt) => (
              <TimerOption
                key={String(opt.value)}
                label={opt.label}
                active={!isCustomActive && durationSeconds === opt.value}
                onClick={() => handlePresetClick(opt.value)}
                className="sm:flex-1 sm:min-w-[92px]"
              />
            ))}
            <input
              type="number"
              min={1}
              max={600}
              placeholder="Άλλο (λεπτά)"
              value={customMinutes}
              onChange={handleCustomChange}
              className={`px-3 py-2 rounded-md text-sm font-medium transition-colors text-center sm:flex-1 sm:min-w-[92px] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                isCustomActive
                  ? 'bg-brand-600 text-white shadow-sm placeholder-white/70'
                  : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-600 placeholder-slate-400 dark:placeholder-slate-500'
              }`}
            />
          </div>
        </section>
      </div>

      <footer className="flex items-center justify-center gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
        <button
          type="button"
          onClick={onStart}
          disabled={!canStart || starting}
          className="px-5 py-2.5 rounded-md bg-brand-600 hover:bg-brand-700 disabled:bg-brand-600/50 disabled:cursor-not-allowed text-white font-medium shadow-sm transition-colors cursor-pointer"
        >
          {starting ? t.sandbox.startingButton : t.sandbox.startButton}
        </button>
      </footer>
    </div>
  )
}

export default SandboxPanel
