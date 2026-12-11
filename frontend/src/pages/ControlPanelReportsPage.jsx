// Helper & Admin Question Reports Pool page (/control-panel/reports).
import { useState } from 'react'
import { ChevronDown, Flag, Hand, RotateCcw } from 'lucide-react'
import PanelNavigation from '../components/layout/PanelNavigation'
import CourseSearchCombobox from '../components/leaderboard/CourseSearchCombobox'
import QuestionForm from '../components/question/QuestionForm'
import ReportCard from '../components/reports/ReportCard'
import ResolveReportModal from '../components/reports/ResolveReportModal'
import Modal from '../components/ui/Modal'
import ConfirmModal from '../components/ui/ConfirmModal'
import Pagination from '../components/ui/Pagination'
import ErrorState from '../components/ui/ErrorState'
import Skeleton from '../components/ui/Skeleton'
import {
  useClaimReport,
  useCourses,
  useDeleteQuestion,
  useMe,
  useQuestionReports,
  useReleaseReport,
  useReportCounts,
  useResolveReport,
} from '../hooks/queries'
import { extractErrorMessage } from '../lib/api'
import { fetchCurrentProfile, checkAchievementsAfter } from '../lib/achievementCelebration'
import { REPORT_REASONS } from '../lib/reportLabels'
import { toast } from '../store/toastStore'
import t from '../content/controlPanel.json'

const OPTION_CLASS = 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
const PAGE_SIZE = 15

const STATUS_TABS = [
  { key: 'OPEN', label: 'Ανοιχτές', countField: 'openCount' },
  { key: 'IN_PROGRESS', label: 'Σε εξέλιξη', countField: 'inProgressCount' },
  { key: 'RESOLVED', label: 'Επιλυμένες', countField: 'resolvedCount' },
  { key: 'DISMISSED', label: 'Απορριφθείσες', countField: 'dismissedCount' },
  { key: 'ALL', label: 'Όλες', countField: null },
]

export default function ControlPanelReportsPage() {
  const { user } = useMe()
  const { data: courses = [] } = useCourses()

  const [statusTab, setStatusTab] = useState('OPEN')
  const [courseId, setCourseId] = useState('')
  const [reason, setReason] = useState('')
  const [mineOnly, setMineOnly] = useState(false)
  const [page, setPage] = useState(0)

  const [busyActionId, setBusyActionId] = useState(null)
  const [editingReport, setEditingReport] = useState(null)
  const [resolveModal, setResolveModal] = useState({ open: false, report: null, status: 'RESOLVED' })
  const [deactivatingReport, setDeactivatingReport] = useState(null)

  const queryParams = {
    status: statusTab === 'ALL' ? undefined : statusTab,
    courseId: courseId || undefined,
    reason: reason || undefined,
    mineOnly: mineOnly ? true : undefined,
    page,
    size: PAGE_SIZE,
  }

  const { counts } = useReportCounts()
  const { data: reportsPage, isPending, error, refetch } = useQuestionReports(queryParams)

  const claimMutation = useClaimReport()
  const releaseMutation = useReleaseReport()
  const resolveMutation = useResolveReport()
  const deleteQuestionMutation = useDeleteQuestion(deactivatingReport?.courseId)

  const reports = reportsPage?.content ?? []
  const totalPages = reportsPage?.totalPages ?? 0

  function handleTabChange(nextTab) {
    setStatusTab(nextTab)
    if (nextTab === 'OPEN' || nextTab === 'RESOLVED' || nextTab === 'DISMISSED') {
      setMineOnly(false)
    }
    setPage(0)
  }

  function handleToggleMine() {
    const next = !mineOnly
    setMineOnly(next)
    if (next) setStatusTab('IN_PROGRESS')
    setPage(0)
  }

  function handleResetFilters() {
    setCourseId('')
    setReason('')
    setMineOnly(false)
    setPage(0)
  }

  async function handleClaim(report) {
    setBusyActionId(report.id)
    try {
      await claimMutation.mutateAsync(report.id)
      toast.success('Ανέλαβες την αναφορά.')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Αδυναμία ανάληψης αναφοράς.'))
    } finally {
      setBusyActionId(null)
    }
  }

  async function handleRelease(report) {
    setBusyActionId(report.id)
    try {
      await releaseMutation.mutateAsync(report.id)
      toast.info('Η αναφορά επέστρεψε στο ανοιχτό pool.')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Αδυναμία αποδέσμευσης αναφοράς.'))
    } finally {
      setBusyActionId(null)
    }
  }

  async function handleConfirmResolve({ reportId, status, resolutionNote, resolveAllForQuestion }) {
    setBusyActionId(reportId)
    try {
      const prevProfile = status === 'RESOLVED' ? await fetchCurrentProfile(user?.username) : null
      await resolveMutation.mutateAsync({
        reportId,
        payload: { status, resolutionNote, resolveAllForQuestion },
      })
      setResolveModal({ open: false, report: null, status: 'RESOLVED' })
      toast.success(status === 'RESOLVED' ? 'Η αναφορά σημειώθηκε ως επιλυμένη!' : 'Η αναφορά απορρίφθηκε.')
      if (status === 'RESOLVED' && user?.username) {
        await checkAchievementsAfter(user.username, prevProfile)
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Αδυναμία ενημέρωσης αναφοράς.'))
    } finally {
      setBusyActionId(null)
    }
  }

  async function handleDeactivateQuestion() {
    if (!deactivatingReport?.question?.id) return
    try {
      await deleteQuestionMutation.mutateAsync(deactivatingReport.question.id)
      toast.success('Η ερώτηση απενεργοποιήθηκε.')
      setDeactivatingReport(null)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Αδυναμία απενεργοποίησης ερώτησης.'))
    }
  }

  const hasSecondaryFilters = Boolean(courseId || reason || mineOnly)

  return (
    <div className="space-y-6 animate-fade-up">
      <PanelNavigation activeTab="/control-panel/reports" />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-200 mb-2">
            {t.reportsPage.title}
          </h1>
          <p className="text-slate-600 dark:text-slate-400 max-w-2xl">
            {t.reportsPage.subtitle}
          </p>
        </div>

        {counts && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleMine}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                mineOnly
                  ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-600'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              <span>Δικές μου</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                  mineOnly ? 'bg-white/20 text-white' : 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                }`}
              >
                {counts.myClaimedCount}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Status Tabs + Secondary Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-4 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusTab === tab.key
            const badgeVal = tab.countField && counts ? counts[tab.countField] : null
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'bg-slate-100/80 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                {badgeVal != null && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums leading-none ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {badgeVal}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-6">
            <CourseSearchCombobox
              courses={courses}
              selectedCourseId={courseId}
              onSelectCourse={(id) => {
                setCourseId(id)
                setPage(0)
              }}
              allowClear
              placeholder="Φιλτράρισμα κατά μάθημα…"
            />
          </div>

          <div className="md:col-span-4 relative">
            <select
              aria-label="Φίλτρο κατηγορίας αναφοράς"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value)
                setPage(0)
              }}
              className="w-full appearance-none pl-4 pr-10 py-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer"
            >
              <option value="" className={OPTION_CLASS}>
                Όλοι οι λόγοι αναφοράς
              </option>
              {REPORT_REASONS.map((r) => (
                <option key={r.value} value={r.value} className={OPTION_CLASS}>
                  {r.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
          </div>

          <div className="md:col-span-2 flex justify-end">
            {hasSecondaryFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Καθαρισμός</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Reports List */}
      {isPending ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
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
            {t.reportsPage.emptyTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            {t.reportsPage.emptyText}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((rep) => (
            <ReportCard
              key={rep.id}
              report={rep}
              currentUser={user}
              busyActionId={busyActionId}
              onClaim={handleClaim}
              onRelease={handleRelease}
              onEditQuestion={(r) => setEditingReport(r)}
              onOpenResolve={(r, status) => setResolveModal({ open: true, report: r, status })}
              onDeactivateQuestion={(r) => setDeactivatingReport(r)}
            />
          ))}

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

      {/* Inline Edit Question Modal */}
      <Modal
        open={editingReport != null}
        onClose={() => setEditingReport(null)}
        title={`Επεξεργασία Ερώτησης #${editingReport?.question?.id ?? ''}`}
        size="lg"
      >
        {editingReport && (
          <QuestionForm
            key={editingReport.question?.id}
            courseId={editingReport.courseId}
            initialQuestion={editingReport.question}
            onUpdated={() => {
              setEditingReport(null)
              toast.success('Η ερώτηση ενημερώθηκε! Μπορείς τώρα να κλείσεις την αναφορά.')
            }}
            onCancel={() => setEditingReport(null)}
          />
        )}
      </Modal>

      {/* Resolve / Dismiss Modal */}
      <ResolveReportModal
        open={resolveModal.open}
        onClose={() => setResolveModal({ open: false, report: null, status: 'RESOLVED' })}
        report={resolveModal.report}
        targetStatus={resolveModal.status}
        submitting={resolveMutation.isPending}
        onConfirm={handleConfirmResolve}
      />

      {/* Deactivate Question Confirm Modal */}
      <ConfirmModal
        open={deactivatingReport != null}
        onClose={() => setDeactivatingReport(null)}
        onConfirm={handleDeactivateQuestion}
        confirming={deleteQuestionMutation.isPending}
        variant="danger"
        title="Απενεργοποίηση ερώτησης"
        message={
          deactivatingReport
            ? `Η ερώτηση #${deactivatingReport.question?.id} θα απενεργοποιηθεί και δεν θα εμφανίζεται πλέον στα κουίζ και τη μελέτη.`
            : ''
        }
        confirmLabel="Απενεργοποίηση"
      />
    </div>
  )
}
