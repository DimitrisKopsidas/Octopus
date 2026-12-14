// Public board of resolved question reports for Community transparency.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, CheckCircle2, Clock, MessageSquare } from 'lucide-react'
import CourseSearchCombobox from '../leaderboard/CourseSearchCombobox'
import UserLink from '../user/UserLink'
import RoleBadge from '../user/RoleBadge'
import Pagination from '../ui/Pagination'
import ErrorState from '../ui/ErrorState'
import Skeleton from '../ui/Skeleton'
import { useCourses, usePublicResolvedReports } from '../../hooks/queries'
import { formatReportDate, getReasonMeta } from '../../lib/reportLabels'

const PAGE_SIZE = 6

export default function CommunityResolvedReports() {
  const { data: courses = [] } = useCourses()
  const [courseId, setCourseId] = useState('')
  const [page, setPage] = useState(0)

  const { data: reportsPage, isPending, error, refetch } = usePublicResolvedReports({
    courseId: courseId || undefined,
    page,
    size: PAGE_SIZE,
  })

  const reports = reportsPage?.content ?? []
  const totalPages = reportsPage?.totalPages ?? 0
  const totalElements = reportsPage?.totalElements ?? 0

  return (
    <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 sm:p-7 shadow-sm space-y-5 animate-fade-up">
      {/* Header + Course filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-brand-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-inner">
            <CheckCircle2 className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span>Πρόσφατες Διορθώσεις Ερωτήσεων</span>
              {!isPending && totalElements > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold tabular-nums bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  {totalElements}
                </span>
              )}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Ερωτήσεις που ελέγχθηκαν και διορθώθηκαν μετά από αναφορές φοιτητών (ανώνυμες αναφορές).
            </p>
          </div>
        </div>

        <div className="w-full md:w-72 shrink-0">
          <CourseSearchCombobox
            courses={courses}
            selectedCourseId={courseId}
            onSelectCourse={(id) => {
              setCourseId(id)
              setPage(0)
            }}
            allowClear
            placeholder="Φίλτρο κατά μάθημα…"
          />
        </div>
      </div>

      {/* Content */}
      {isPending ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {courseId
              ? 'Δεν υπάρχουν επιλυμένες αναφορές για το επιλεγμένο μάθημα.'
              : 'Δεν υπάρχουν ακόμα επιλυμένες αναφορές ερωτήσεων.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reports.map((rep) => {
              const reasonMeta = getReasonMeta(rep.reason)
              return (
                <article
                  key={rep.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-4 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${reasonMeta.tone}`}>
                        {reasonMeta.label}
                      </span>
                      <Link
                        to={`/courses/${rep.courseId}/start`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate max-w-[12rem]">{rep.courseName}</span>
                      </Link>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        <span>Ερώτηση #{rep.questionId}</span>
                        {!rep.questionActive && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 normal-case tracking-normal">
                            Απενεργοποιήθηκε
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-2 break-words">
                        {rep.questionTitle}
                      </p>
                    </div>

                    {rep.comment && (
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 px-3 py-2 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <MessageSquare className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                        <p className="line-clamp-2 break-words">{rep.comment}</p>
                      </div>
                    )}

                    <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/60 px-3 py-2.5 text-xs text-slate-700 dark:text-slate-200">
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">Απάντηση: </span>
                      <span className="break-words">
                        {rep.resolutionNote || 'Η ερώτηση ελέγχθηκε και διορθώθηκε.'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-400">
                    {rep.resolvedByPublicName ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span>Επίλυση:</span>
                        <UserLink username={rep.resolvedByUsername}>{rep.resolvedByPublicName}</UserLink>
                        {rep.resolvedByRole && <RoleBadge role={rep.resolvedByRole} className="scale-90 origin-left" />}
                      </span>
                    ) : (
                      <span>Επιλύθηκε</span>
                    )}

                    {rep.resolvedAt && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        <span>{formatReportDate(rep.resolvedAt)}</span>
                      </span>
                    )}
                  </div>
                </article>
              )
            })}
          </div>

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
    </section>
  )
}
