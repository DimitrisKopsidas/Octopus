// Timer preset buttons + custom-minute input. Shared by SandboxPanel and MistakesQuizPanel.
import { useState } from 'react'
import TimerOption from './TimerOption'
import t from '../../content/courseStart.json'

function TimerPicker({ durationSeconds, setDurationSeconds, timerOptions }) {
  const [customMinutes, setCustomMinutes] = useState(() => {
    if (durationSeconds != null && timerOptions.every((opt) => opt.value !== durationSeconds)) {
      return String(Math.min(600, Math.max(1, Math.round(durationSeconds / 60))))
    }
    return ''
  })

  function handlePresetClick(value) {
    setCustomMinutes('')
    setDurationSeconds(value)
  }

  function handleCustomChange(e) {
    const val = e.target.value
    if (val === '') {
      setCustomMinutes('')
      setDurationSeconds(null)
      return
    }
    const parsed = parseInt(val, 10)
    if (!isNaN(parsed) && parsed > 0) {
      const clamped = Math.min(parsed, 600)
      setCustomMinutes(String(clamped))
      setDurationSeconds(clamped * 60)
    } else {
      setCustomMinutes(val)
    }
  }

  const isCustomActive = customMinutes !== '' && timerOptions.every((opt) => opt.value !== durationSeconds)

  return (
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
  )
}

export default TimerPicker
