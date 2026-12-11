// Custom Greek calendar date picker (YYYY-MM-DD value, Monday-first, opens as a nested modal via portal).
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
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

  // Capture-phase Escape closes only this nested calendar, keeping any parent Modal open.
  useEffect(() => {
    if (!open) return
    function onKey(e) {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open])

  function openCalendar() {
    const target = parseIsoDate(value) || today
    setViewYear(target.year)
    setViewMonth(target.month)
    setOpen(true)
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
    <div className="space-y-1.5">
      {label && (
        <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
          {label}
        </span>
      )}

      <button
        type="button"
        onClick={openCalendar}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border bg-slate-50/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm transition-colors cursor-pointer"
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

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={label ? `Επιλογή ημερομηνίας (${label})` : 'Επιλογή ημερομηνίας'}
          >
            <div
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] animate-fadeIn"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />

            <div
              className="relative w-full max-w-xs rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-4 animate-reveal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {label ? `Ημερομηνία (${label})` : 'Επιλογή ημερομηνίας'}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Κλείσιμο"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Month / Year nav */}
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Προηγούμενος μήνας"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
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
                      className={`h-9 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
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

              {/* Quick actions */}
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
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
                {value && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange('')
                      setOpen(false)
                    }}
                    className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Καθαρισμός
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}

export default DatePicker
