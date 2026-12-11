// Segmented pool switcher shared across CourseStart panels (EXAM / MIDTERM, optional ALL for mistakes).
function ExamTypeToggle({ value, onChange, includeAll = false, counts = null }) {
  const options = [
    ...(includeAll ? [{ id: 'ALL', label: 'Όλα', count: counts?.totalCount }] : []),
    { id: 'EXAM', label: 'Τελική Εξέταση', count: counts?.examCount },
    { id: 'MIDTERM', label: 'Πρόοδος', count: counts?.midtermCount },
  ]

  return (
    <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
      {options.map((opt) => {
        const active = value === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`flex-1 py-2 px-2 text-xs sm:text-sm font-medium rounded-md transition-colors text-center cursor-pointer flex items-center justify-center gap-1.5 ${
              active
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <span className="truncate">{opt.label}</span>
            {opt.count != null && (
              <span
                className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                  active
                    ? 'bg-brand-100 dark:bg-brand-900/60 text-brand-700 dark:text-brand-300'
                    : 'bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export default ExamTypeToggle
