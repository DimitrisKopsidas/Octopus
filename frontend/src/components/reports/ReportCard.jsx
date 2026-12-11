// Single report card in the Helper/Admin Pool (/control-panel/reports).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  Hand,
  Lock,
  MessageSquare,
  PowerOff,
  Undo2,
  XCircle,
} from 'lucide-react'
import UserLink from '../user/UserLink'
import RoleBadge from '../user/RoleBadge'
import QuestionImage from '../question/QuestionImage'
import QuestionAuthor from '../question/QuestionAuthor'
import { isAdmin } from '../../lib/roles'
import { isSameUser } from '../../lib/profiles'
import { getReasonMeta, getStatusMeta } from '../../lib/reportLabels'

function formatTimestamp(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('el-GR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function ReportCard({
  report,
  currentUser,
  onClaim,
  onRelease,
  onEditQuestion,
  onOpenResolve,
  onDeactivateQuestion,
  busyActionId = null,
}) {
  const [expanded, setExpanded] = useState(false)

  const reasonMeta = getReasonMeta(report.reason)
  const statusMeta = getStatusMeta(report.status)
  const q = report.question
  const isActiveReport = report.status === 'OPEN' || report.status === 'IN_PROGRESS'
  const claimedByMe = isSameUser(currentUser, report.claimedByUsername)
  const lockedByOther = report.status === 'IN_PROGRESS' && !claimedByMe && !isAdmin(currentUser)
  const canRelease = report.status === 'IN_PROGRESS' && (claimedByMe || isAdmin(currentUser))
  const isBusy = busyActionId === report.id

  return (
    <article className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden transition-colors">
      <div className="p-5 sm:p-6 space-y-4">
        {/* Top Meta Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${statusMeta.tone}`}>
              {statusMeta.label}
            </span>
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${reasonMeta.tone}`}>
              {reasonMeta.label}
            </span>
            {report.otherOpenCount > 0 && isActiveReport && (
              <span
                title="Άλλες ενεργές αναφορές για την ίδια ερώτηση"
                className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20 tabular-nums"
              >
                +{report.otherOpenCount} παρόμοιες
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <Link
              to={`/control-panel/courses/${report.courseId}`}
              className="inline-flex items-center gap-1.5 font-medium hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{report.courseName}</span>
            </Link>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTimestamp(report.created)}</span>
            </span>
          </div>
        </div>

        {/* Reporter Comment */}
        {report.comment && (
          <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 px-4 py-3 flex items-start gap-2.5">
            <MessageSquare className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed break-words">
              {report.comment}
            </p>
          </div>
        )}

        {/* Question Preview */}
        {q && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  <span>Ερώτηση #{q.id}</span>
                  {q.examType === 'MIDTERM' && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60 normal-case tracking-normal">
                      Πρόοδος
                    </span>
                  )}
                  {!q.isActive && (
                    <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 normal-case tracking-normal">
                      Απενεργοποιημένη
                    </span>
                  )}
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
                  {q.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-600 transition-colors cursor-pointer"
              >
                <span>{expanded ? 'Απόκρυψη' : `Απαντήσεις (${q.answers?.length ?? 0})`}</span>
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {expanded && (
              <div className="space-y-3 pt-1">
                {q.imageUrl && (
                  <div className="flex justify-center">
                    <QuestionImage src={q.imageUrl} alt={q.title} className="max-h-56" />
                  </div>
                )}

                <ul className="space-y-1.5">
                  {(q.answers || []).map((a) => (
                    <li
                      key={a.id}
                      className={`flex items-start gap-2.5 px-3 py-2 rounded-lg border text-sm ${
                        a.isCorrect
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <span className="shrink-0 font-bold">{a.isCorrect ? '✓' : '·'}</span>
                      <span className="flex-1 break-words">{a.title}</span>
                    </li>
                  ))}
                </ul>

                <QuestionAuthor name={q.createdByName} username={q.createdByUsername} />
              </div>
            )}
          </div>
        )}

        {/* Attribution + Resolution Note */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex items-center gap-1.5">
              <span>Αναφορά από:</span>
              <UserLink username={report.reporterUsername}>
                {report.reporterPublicName || 'Χρήστης'}
              </UserLink>
              {report.reporterRole && <RoleBadge role={report.reporterRole} className="scale-90 origin-left" />}
            </span>

            {report.status === 'IN_PROGRESS' && report.claimedByPublicName && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                <Hand className="w-3 h-3" />
                <span>Ανέλαβε:</span>
                <UserLink username={report.claimedByUsername}>
                  {claimedByMe ? `${report.claimedByPublicName} (εσύ)` : report.claimedByPublicName}
                </UserLink>
              </span>
            )}

            {(report.status === 'RESOLVED' || report.status === 'DISMISSED') && report.resolvedByPublicName && (
              <span className="inline-flex items-center gap-1.5">
                <span>{report.status === 'RESOLVED' ? 'Επίλυση από:' : 'Απόρριψη από:'}</span>
                <UserLink username={report.resolvedByUsername}>{report.resolvedByPublicName}</UserLink>
                {report.resolvedAt && (
                  <span className="text-slate-400">({formatTimestamp(report.resolvedAt)})</span>
                )}
              </span>
            )}
          </div>
        </div>

        {report.resolutionNote && (
          <div className="rounded-lg bg-slate-100 dark:bg-slate-800/60 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-300">
            <span className="font-semibold">Σημείωση επίλυσης: </span>
            <span>{report.resolutionNote}</span>
          </div>
        )}

        {/* Action Buttons */}
        {isActiveReport && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <div className="flex flex-wrap items-center gap-2">
              {lockedByOther ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <Lock className="w-3.5 h-3.5 text-sky-500" />
                  <span>Σε επεξεργασία από {report.claimedByPublicName || `@${report.claimedByUsername}`}</span>
                </span>
              ) : (
                <>
                  {report.status === 'OPEN' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onClaim?.(report)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/60 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Hand className="w-3.5 h-3.5" />
                      <span>Ανάληψη</span>
                    </button>
                  )}

                  {canRelease && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRelease?.(report)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      <span>Αποδέσμευση</span>
                    </button>
                  )}

                  {q && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onEditQuestion?.(report)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-700 dark:hover:text-brand-300 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Επεξεργασία Ερώτησης</span>
                    </button>
                  )}

                  {q?.isActive && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDeactivateQuestion?.(report)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-transparent hover:border-rose-200 dark:hover:border-rose-900/60 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <PowerOff className="w-3.5 h-3.5" />
                      <span>Απενεργοποίηση</span>
                    </button>
                  )}
                </>
              )}
            </div>

            {!lockedByOther && (
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onOpenResolve?.(report, 'DISMISSED')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Απόρριψη</span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onOpenResolve?.(report, 'RESOLVED')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Επίλυση</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

export default ReportCard
