// Student's own question reports history & responses (/my-reports).
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Flag,
  MessageSquare,
  Sparkles,
} from 'lucide-react'
import UserLink from '../components/user/UserLink'
import RoleBadge from '../components/user/RoleBadge'
import Pagination from '../components/ui/Pagination'
import ErrorState from '../components/ui/ErrorState'
import Skeleton from '../components/ui/Skeleton'
import {
  useMarkMyReportsSeen,
  useMe,
  useMyReports,
  useMyUnreadReportsCount,
} from '../hooks/queries'
import { formatReportDate, getReasonMeta } from '../lib/reportLabels'

const PAGE_SIZE = 15

export default function MyReportsPage() {
  const { user, isLoading: authLoading } = useMe()
  const [page, setPage] = useState(0)
  const qc = useQueryClient()

  const { unreadCount } = useMyUnreadReportsCount({ enabled: Boolean(user) })
  const { mutate: markSeen } = useMarkMyReportsSeen()
  const markedRef = useRef(false)

  const { data: reportsPage, isPending, isFetching, error, refetch } = useMyReports(
    { page, size: PAGE_SIZE },
    { enabled: Boolean(user) }
  )

  const reports = reportsPage?.content ?? []
  const hasUnreadInList = reports.some((r) => r.unread)

  // Wait until the fresh list has loaded with unread flags before marking seen in DB,
  // so the user still sees which report(s) were newly answered on this visit.
  useEffect(() => {
    if (user && !isPending && !isFetching && !error && reportsPage && !markedRef.current) {
      if (hasUnreadInList || unreadCount > 0) {
        markedRef.current = true
        markSeen()
      }
    }
  }, [user, isPending, isFetching, error, reportsPage, hasUnreadInList, unreadCount, markSeen])

  // Clear cached unread flags when leaving the page so the next visit shows them as read.
  useEffect(() => {
    return () => {
      if (markedRef.current) {
        qc.invalidateQueries({ queryKey: ['reports', 'mine'] })
      }
    }
  }, [qc])

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto py-8 space-y-4">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-12">
        <div className="bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900/60 text-amber-500 flex items-center justify-center mx-auto">
            <Flag className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Οι Αναφορές μου</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Συνδέσου για να παρακολουθείς την πορεία και τις απαντήσεις στις αναφορές ερωτήσεων που έχεις στείλει.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            Σύνδεση
          </Link>
        </div>
      </div>
    )
  }

  const totalPages = reportsPage?.totalPages ?? 0
  const totalElements = reportsPage?.totalElements ?? 0
  const newRepliesCount = reports.filter((r) => r.unread).length

  return (
    <div className="max-w-4xl mx-auto py-4 sm:py-6 space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Οι Αναφορές μου
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base">
            Δες αν οι αναφορές σου βρίσκονται σε εξέλιξη ή έχουν απαντηθεί από την ομάδα.
          </p>
        </div>

        {!isPending && totalElements > 0 && (
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
            {totalElements} {totalElements === 1 ? 'αναφορά' : 'αναφορές'}
          </span>
        )}
      </div>

      {!isPending && newRepliesCount > 0 && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/35 px-4 py-3 flex items-center gap-3 text-sm text-emerald-900 dark:text-emerald-200">
          <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <p className="font-medium">
            {newRepliesCount === 1
              ? 'Έχεις 1 νέα απάντηση στις αναφορές σου.'
              : `Έχεις ${newRepliesCount} νέες απαντήσεις στις αναφορές σου.`}
          </p>
        </div>
      )}

      {/* List */}
      {isPending ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : reports.length === 0 ? (
        <div className="bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl p-10 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900/60 text-amber-500 flex items-center justify-center mx-auto">
            <Flag className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Δεν έχεις στείλει αναφορές ακόμα
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Όταν εντοπίσεις κάποιο λάθος ή ασάφεια σε ερώτηση, πάτησε «Αναφορά» και θα βλέπεις εδώ την απάντηση.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((rep) => {
            const reasonMeta = getReasonMeta(rep.reason)
            const isAnswered = rep.status === 'RESOLVED' || rep.status === 'DISMISSED'
            const isResolved = rep.status === 'RESOLVED'

            const cardTone = isAnswered
              ? rep.unread
                ? 'border-emerald-400/90 dark:border-emerald-500/70 ring-1 ring-emerald-400/20'
                : 'border-emerald-200/80 dark:border-emerald-900/60'
              : 'border-amber-200/80 dark:border-amber-900/50'

            const statusBadgeTone = isAnswered
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
              : 'bg-amber-50/90 dark:bg-amber-950/35 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60'

            return (
              <article
                key={rep.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl border shadow-sm p-5 sm:p-6 space-y-4 transition-colors ${cardTone}`}
              >
                {/* Badges + Course/Date */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${statusBadgeTone}`}>
                      {isAnswered ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                      <span>{isAnswered ? 'Απαντήθηκε' : 'Σε εξέλιξη'}</span>
                    </span>
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${reasonMeta.tone}`}>
                      {reasonMeta.label}
                    </span>
                    {rep.unread && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100/90 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300/80 dark:border-emerald-700">
                        <Sparkles className="w-3 h-3" />
                        <span>Νέα απάντηση</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <Link
                      to={`/courses/${rep.courseId}/start`}
                      className="inline-flex items-center gap-1.5 font-medium hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{rep.courseName}</span>
                    </Link>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatReportDate(rep.created)}</span>
                    </span>
                  </div>
                </div>

                {/* Question Summary */}
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-4 py-3 space-y-1">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    <span>Ερώτηση #{rep.questionId}</span>
                    {!rep.questionActive && (
                      <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 normal-case tracking-normal">
                        Απενεργοποιημένη
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed break-words">
                    {rep.questionTitle}
                  </p>
                </div>

                {/* User's comment */}
                {rep.comment && (
                  <div className="rounded-xl bg-stone-50/90 dark:bg-slate-800/40 border border-stone-200/80 dark:border-slate-700/70 px-4 py-3 flex items-start gap-2.5">
                    <MessageSquare className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed break-words">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-0.5">
                        Το σχόλιό σου
                      </span>
                      {rep.comment}
                    </div>
                  </div>
                )}

                {/* Team Response vs In Progress */}
                {isAnswered ? (
                  <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/25 px-4 py-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Απάντηση ομάδας</span>
                      </span>

                      {rep.resolvedByPublicName && (
                        <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                          <UserLink username={rep.resolvedByUsername}>{rep.resolvedByPublicName}</UserLink>
                          {rep.resolvedByRole && <RoleBadge role={rep.resolvedByRole} className="scale-90 origin-left" />}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                      {rep.resolutionNote ||
                        (isResolved
                          ? 'Η αναφορά εξετάστηκε και η ερώτηση ενημερώθηκε.'
                          : 'Η αναφορά εξετάστηκε και η ερώτηση κρίθηκε σωστή ως έχει.')}
                    </p>

                    {rep.resolvedAt && (
                      <div className="pt-1.5 border-t border-emerald-200/60 dark:border-emerald-900/40 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <Clock className="w-3 h-3" />
                        <span>{formatReportDate(rep.resolvedAt)}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200/70 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Η αναφορά βρίσκεται σε εξέλιξη και θα εξεταστεί σύντομα από την ομάδα.</span>
                  </div>
                )}
              </article>
            )
          })}

          <Pagination
            page={page + 1}
            totalPages={totalPages}
            onChange={(nextOneBased) => setPage(nextOneBased - 1)}
            prevLabel="Προηγούμενη"
            nextLabel="Επόμενη"
            pageTemplate="Σελίδα {current} / {total}"
          />
        </div>
      )}
    </div>
  )
}
