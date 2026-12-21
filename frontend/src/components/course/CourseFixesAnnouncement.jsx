// Announcement banner + details modal for recently resolved question reports in a course (14-day window).
import { useMemo, useState } from 'react'
import { CheckCircle2, Clock, MessageSquare, Sparkles, X } from 'lucide-react'
import Modal from '../ui/Modal'
import UserLink from '../user/UserLink'
import RoleBadge from '../user/RoleBadge'
import { useCourseResolvedUpdates, useMarkCourseUpdatesSeen, useMe } from '../../hooks/queries'
import { formatReportDate, getReasonMeta } from '../../lib/reportLabels'

function guestStorageKey(courseId) {
  return `octopus.courseFixesSeen.${courseId}`
}

function readGuestSeenAt(courseId) {
  try {
    return localStorage.getItem(guestStorageKey(courseId))
  } catch {
    return null
  }
}

function writeGuestSeenAt(courseId, iso) {
  try {
    localStorage.setItem(guestStorageKey(courseId), iso)
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
}

function maxIsoTimestamp(items) {
  let maxMs = Date.now()
  for (const item of items) {
    if (!item.resolvedAt) continue
    const ms = new Date(item.resolvedAt).getTime()
    if (!Number.isNaN(ms) && ms > maxMs) {
      maxMs = ms
    }
  }
  return new Date(maxMs).toISOString()
}

function getUpdateBadgeMeta(item) {
  if (item.source === 'DIRECT_EDIT') {
    if (item.changeType === 'ANSWER_CHANGED') {
      return {
        label: 'Αλλαγή σωστής απάντησης',
        tone: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900/70',
      }
    }
    return {
      label: 'Ενημέρωση ερώτησης',
      tone: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-900/70',
    }
  }
  return getReasonMeta(item.reason)
}

export default function CourseFixesAnnouncement({ courseId }) {
  const { user, isLoading: authLoading } = useMe()
  const userKey = user?.id ? String(user.id) : 'guest'
  const isGuest = !user

  const [guestSeenAt, setGuestSeenAt] = useState(() => readGuestSeenAt(courseId))
  const [modalOpen, setModalOpen] = useState(false)
  const [modalItems, setModalItems] = useState([])

  const { data } = useCourseResolvedUpdates(courseId, userKey, {
    enabled: !authLoading && Boolean(courseId),
  })
  const { mutate: markSeen } = useMarkCourseUpdatesSeen(userKey)

  const liveItems = useMemo(() => {
    const rawItems = data?.items ?? []
    if (!isGuest) return rawItems
    const seenMs = guestSeenAt ? new Date(guestSeenAt).getTime() : NaN
    return rawItems.map((item) => {
      if (!guestSeenAt || Number.isNaN(seenMs)) {
        return { ...item, unread: true }
      }
      const resolvedMs = item.resolvedAt ? new Date(item.resolvedAt).getTime() : 0
      return { ...item, unread: resolvedMs > seenMs }
    })
  }, [data, isGuest, guestSeenAt])

  const liveUnseenCount = useMemo(
    () => liveItems.filter((item) => item.unread).length,
    [liveItems]
  )

  const persistSeen = () => {
    if (isGuest) {
      const seenIso = maxIsoTimestamp(liveItems)
      writeGuestSeenAt(courseId, seenIso)
      setGuestSeenAt(seenIso)
      return
    }
    markSeen(courseId)
  }

  const handleOpen = () => {
    setModalItems(liveItems)
    setModalOpen(true)
    if (liveUnseenCount > 0) {
      persistSeen()
    }
  }

  const handleDismiss = () => {
    persistSeen()
  }

  const handleClose = () => {
    setModalOpen(false)
  }

  if (!modalOpen && liveUnseenCount === 0) {
    return null
  }

  const bannerText =
    liveUnseenCount === 1
      ? '1 ερώτηση ενημερώθηκε πρόσφατα σε αυτό το μάθημα.'
      : `${liveUnseenCount} ερωτήσεις ενημερώθηκαν πρόσφατα σε αυτό το μάθημα.`

  return (
    <>
      {liveUnseenCount > 0 && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/85 dark:bg-emerald-950/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-emerald-900 dark:text-emerald-200"
        >
          <button
            type="button"
            onClick={handleOpen}
            className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer group"
          >
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-medium group-hover:underline underline-offset-2">
              {bannerText}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button
              type="button"
              onClick={handleOpen}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
            >
              {liveUnseenCount === 1 ? 'Δες την αλλαγή' : 'Δες τις αλλαγές'}
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Απόκρυψη ανακοίνωσης"
              className="w-7 h-7 flex items-center justify-center rounded-lg text-emerald-700/70 dark:text-emerald-300/70 hover:text-emerald-900 dark:hover:text-emerald-100 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={handleClose}
        title="Πρόσφατες Ενημερώσεις Ερωτήσεων"
        size="lg"
      >
        <div className="p-5 sm:p-6 space-y-4">
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Ερωτήσεις του μαθήματος που ελέγχθηκαν, διορθώθηκαν ή ενημερώθηκαν τις τελευταίες 14 ημέρες.
          </p>

          <div className="space-y-3">
            {modalItems.map((item) => {
              const badgeMeta = getUpdateBadgeMeta(item)
              const isDirectEdit = item.source === 'DIRECT_EDIT'
              const cardTone = item.unread
                ? 'border-emerald-400/90 dark:border-emerald-500/70 ring-1 ring-emerald-400/20'
                : 'border-slate-200/80 dark:border-slate-800'

              return (
                <article
                  key={item.id}
                  className={`rounded-2xl border bg-slate-50/60 dark:bg-slate-950/40 p-4 space-y-3 ${cardTone}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeMeta.tone}`}>
                        {badgeMeta.label}
                      </span>
                      {item.unread && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100/90 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300/80 dark:border-emerald-700">
                          <Sparkles className="w-3 h-3" />
                          <span>{isDirectEdit ? 'Νέα ενημέρωση' : 'Νέα διόρθωση'}</span>
                        </span>
                      )}
                    </div>

                    {item.resolvedAt && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <Clock className="w-3 h-3" />
                        <span>{formatReportDate(item.resolvedAt)}</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      <span>Ερώτηση #{item.questionId}</span>
                      {!item.questionActive && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 normal-case tracking-normal">
                          Απενεργοποιήθηκε
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 break-words leading-relaxed">
                      {item.questionTitle}
                    </p>
                  </div>

                  {item.comment && (
                    <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 px-3 py-2 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <MessageSquare className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <p className="break-words">{item.comment}</p>
                    </div>
                  )}

                  <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/60 px-3 py-2.5 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="break-words">
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        {isDirectEdit ? 'Αλλαγή: ' : 'Απάντηση: '}
                      </span>
                      <span>{item.resolutionNote || 'Η ερώτηση ελέγχθηκε και διορθώθηκε.'}</span>
                    </div>
                  </div>

                  {item.resolvedByPublicName && (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                      <span>{isDirectEdit ? 'Ενημέρωση από:' : 'Επίλυση:'}</span>
                      <UserLink username={item.resolvedByUsername}>{item.resolvedByPublicName}</UserLink>
                      {item.resolvedByRole && <RoleBadge role={item.resolvedByRole} className="scale-90 origin-left" />}
                    </div>
                  )}
                </article>
              )
            })}
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
            >
              Κλείσιμο
            </button>
          </div>
        </div>
      </Modal>
    </>
  )
}
