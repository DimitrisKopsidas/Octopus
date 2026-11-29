// Custom Greek calendar date picker (YYYY-MM-DD value, Monday-first, dark-mode & modal-safe).
import { useMemo, useState } from 'react'
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react'

const MONTHS_EL = [
  'Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος',
  'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος',
]
const WEEKDAYS_EL = ['Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα', 'Κυ']

function toIsoDate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function parseIsoDate(value) {
  if (!value) return null
  const [y, m, d] = value.split('-').map(Number)
  if (!y || !m || !d) return null
  return { year: y, month: m - 1, day: d }
}

function formatDisplay(value) {
  const parsed = parseIsoDate(value)
  if (!parsed) return null
  return `${String(parsed.day).padStart(2, '0')} ${MONTHS_EL[parsed.month].slice(0, 3)} ${parsed.year}`
}

function DatePicker({ value, onChange, label, placeholder = 'Επιλογή ημερομηνίας', minDate, maxDate }) {
  const today = useMemo(() => {
    const d = new Date()
    return { year: d.getFullYear(), month: d.getMonth(), day: d.getDate() }
  }, [])
  const todayIso = toIsoDate(today.year, today.month, today.day)

  const [open, setOpen] = useState(false)
  const initial = parseIsoDate(value) || today
  const [viewYear, setViewYear] = useState(initial.year)
  const [viewMonth, setViewMonth] = useState(initial.month)

  function toggleOpen() {
    if (!open) {
      const target = parseIsoDate(value) || today
      setViewYear(target.year)
      setViewMonth(target.month)
    }
    setOpen((prev) => !prev)
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const cells = useMemo(() => {
    const firstWeekday = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7 // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const out = []
    for (let i = 0; i < firstWeekday; i++) out.push(null)
    for (let d = 1; d <= daysInMonth; d++) out.push(d)
    return out
  }, [viewYear, viewMonth])

  const display = formatDisplay(value)

  return (
    <div className="space-y-2">
      {label && (
        <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
          {label}
        </span>
      )}

      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-sm transition-colors cursor-pointer ${
          open
            ? 'bg-white dark:bg-slate-900 border-brand-500 ring-2 ring-brand-500/20'
            : 'bg-slate-50/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-600'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Calendar className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
          <span
            className={`truncate ${
              display
                ? 'font-semibold text-slate-900 dark:text-slate-100'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {display || placeholder}
          </span>
        </span>

        {value && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Καθαρισμός ημερομηνίας"
            onClick={(e) => {
              e.stopPropagation()
              onChange('')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation()
                e.preventDefault()
                onChange('')
              }
            }}
            className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        )}
      </button>

      {open && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-lg p-3 animate-fade-up">
          {/* Month / Year header */}
          <div className="flex items-center justify-between mb-2.5">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Προηγούμενος μήνας"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
              {MONTHS_EL[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Επόμενος μήνας"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS_EL.map((wd) => (
              <span
                key={wd}
                className="text-center text-[11px] font-semibold text-slate-400 dark:text-slate-500 py-1"
              >
                {wd}
              </span>
            ))}
          </div>

          {/* Day grid */}
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (day == null) return <span key={`empty-${idx}`} />
              const iso = toIsoDate(viewYear, viewMonth, day)
              const isSelected = iso === value
              const isToday = iso === todayIso
              const disabled = Boolean((minDate && iso < minDate) || (maxDate && iso > maxDate))

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(iso)
                    setOpen(false)
                  }}
                  className={`h-8 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                    disabled
                      ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                      : isSelected
                        ? 'bg-brand-600 text-white shadow-sm cursor-pointer'
                        : isToday
                          ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 ring-1 ring-brand-300 dark:ring-brand-800 hover:bg-brand-100 dark:hover:bg-brand-900/60 cursor-pointer'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                  }`}
                >
                  {day}
                </button>
              )
            })}
          </div>

          {/* Footer quick actions */}
          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                if ((!minDate || todayIso >= minDate) && (!maxDate || todayIso <= maxDate)) {
                  onChange(todayIso)
                  setOpen(false)
                }
              }}
              className="font-semibold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
            >
              Σήμερα
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Κλείσιμο
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default DatePicker
