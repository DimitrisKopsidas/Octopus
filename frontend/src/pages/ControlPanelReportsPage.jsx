// Helper & Admin Question Reports Pool page (/control-panel/reports).
import { useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  Edit3,
  Flag,
  Hand,
  PowerOff,
  RefreshCw,
  SlidersHorizontal,
  Undo2,
  XCircle,
} from 'lucide-react'
import PanelNavigation from '../components/layout/PanelNavigation'
import QuestionForm from '../components/question/QuestionForm'
import ReportCard from '../components/reports/ReportCard'
import ReportsFilterModal from '../components/reports/ReportsFilterModal'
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
import { getReasonMeta } from '../lib/reportLabels'
import { toast } from '../store/toastStore'
import t from '../content/controlPanel.json'

const PAGE_SIZE = 15
const DEFAULT_FILTERS = { status: 'OPEN', courseId: '', reason: '', mineOnly: false }

const STATUS_TABS = [
  { key: 'OPEN', label: 'Ανοιχτές', countField: 'openCount' },
  { key: 'IN_PROGRESS', label: 'Σε εξέλιξη', countField: 'inProgressCount' },
  { key: 'RESOLVED', label: 'Επιλυμένες', countField: 'resolvedCount' },
  { key: 'DISMISSED', label: 'Απορριφθείσες', countField: 'dismissedCount' },
  { key: 'ALL', label: 'Όλες', countField: null },
]

function countModalFilters(f) {
  return (f.courseId ? 1 : 0) + (f.reason ? 1 : 0)
}

const ACTION_GUIDE = [
  {
    icon: Hand,
    label: 'Ανάληψη',
    iconTone: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border-sky-200/80 dark:border-sky-800/70',
    description: 'Κλειδώνει την αναφορά σε εσένα ώστε να μη δουλεύει ταυτόχρονα άλλος helper στην ίδια ερώτηση.',
  },
  {
    icon: Undo2,
    label: 'Αποδέσμευση',
    iconTone: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700',
    description: 'Επιστρέφει την αναφορά στο ανοιχτό pool για να την αναλάβει άλλος.',
  },
  {
    icon: Edit3,
    label: 'Επεξεργασία Ερώτησης',
    iconTone: 'bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 border-brand-200/80 dark:border-brand-800/70',
    description: 'Ανοίγει τη φόρμα διόρθωσης της ερώτησης (εκφώνηση, εικόνα, σωστές απαντήσεις).',
  },
  {
    icon: PowerOff,
    label: 'Απενεργοποίηση',
    iconTone: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200/80 dark:border-rose-900/70',
    description: 'Αφαιρεί την ερώτηση από κουίζ και μελέτη (soft-delete). Δεν κλείνει την αναφορά — μετά πάτα «Επίλυση».',
  },
  {
    icon: CheckCircle2,
    label: 'Επίλυση',
    iconTone: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800/70',
    description: 'Κλείνει την αναφορά αφού διορθώσεις ή απενεργοποιήσεις την ερώτηση. Μετράει στο badge Επιλυτής (εκτός από δικές σου αναφορές).',
  },
  {
    icon: XCircle,
    label: 'Απόρριψη',
    iconTone: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200/80 dark:border-slate-700',
    description: 'Κλείνει μόνο την αναφορά χωρίς αλλαγή στην ερώτηση (όταν είναι ήδη σωστή). Δεν μετράει στο badge Επιλυτής.',
  },
]

const ICON_BTN =
  'relative inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-brand-400 dark:hover:border-brand-600 hover:text-brand-600 dark:hover:text-brand-400 disabled:opacity-60 transition-colors cursor-pointer'

export default function ControlPanelReportsPage() {
  const { user } = useMe()
  const { data: courses = [] } = useCourses()

  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [filterOpen, setFilterOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [draft, setDraft] = useState(DEFAULT_FILTERS)
  const [page, setPage] = useState(0)

  const [busyActionId, setBusyActionId] = useState(null)
  const [editingReport, setEditingReport] = useState(null)
  const [resolveModal, setResolveModal] = useState({ open: false, report: null, status: 'RESOLVED' })
  const [deactivatingReport, setDeactivatingReport] = useState(null)

  const queryParams = {
    status: filters.status === 'ALL' ? undefined : filters.status,
    courseId: filters.courseId || undefined,
    reason: filters.reason || undefined,
    mineOnly: filters.mineOnly ? true : undefined,
    page,
    size: PAGE_SIZE,
  }

  const { counts, refetch: refetchCounts, isFetching: countsFetching } = useReportCounts()
  const { data: reportsPage, isPending, isFetching, error, refetch } = useQuestionReports(queryParams)

  const claimMutation = useClaimReport()
  const releaseMutation = useReleaseReport()
  const resolveMutation = useResolveReport()
  const deleteQuestionMutation = useDeleteQuestion(deactivatingReport?.courseId)

  const reports = reportsPage?.content ?? []
  const totalPages = reportsPage?.totalPages ?? 0
  const totalElements = reportsPage?.totalElements ?? 0

  function stepBackIfLastOnPage() {
    if (reports.length <= 1 && page > 0 && filters.status !== 'ALL') {
      setPage((p) => Math.max(0, p - 1))
    }
  }

  function handleTabChange(nextStatus) {
    setFilters((prev) => ({
      ...prev,
      status: nextStatus,
      mineOnly: nextStatus === 'IN_PROGRESS' ? prev.mineOnly : false,
    }))
    setPage(0)
  }

  function handleToggleMine() {
    setFilters((prev) => {
      const nextMine = !prev.mineOnly
      return {
        ...prev,
        mineOnly: nextMine,
        status: nextMine ? 'IN_PROGRESS' : prev.status,
      }
    })
    setPage(0)
  }

  function openFilters() {
    setDraft(filters)
    setFilterOpen(true)
  }

  function applyFilters() {
    setFilters((prev) => ({
      ...prev,
      courseId: draft.courseId,
      reason: draft.reason,
    }))
    setPage(0)
    setFilterOpen(false)
  }

  function resetDraftFilters() {
    setDraft((prev) => ({ ...prev, courseId: '', reason: '' }))
  }

  function handleResetFilters() {
    setFilters((prev) => ({ ...prev, courseId: '', reason: '', mineOnly: false }))
    setPage(0)
  }

  function handleRefresh() {
    refetch()
    refetchCounts()
  }

  async function handleClaim(report) {
    setBusyActionId(report.id)
    try {
      await claimMutation.mutateAsync(report.id)
      stepBackIfLastOnPage()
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
      stepBackIfLastOnPage()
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
      stepBackIfLastOnPage()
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

  const activeFilterCount = countModalFilters(filters)
  const draftFilterCount = countModalFilters(draft)
  const hasSecondaryFilters = activeFilterCount > 0 || filters.mineOnly
  const refreshing = (isFetching || countsFetching) && !isPending
  const selectedCourseName = filters.courseId
    ? courses.find((c) => String(c.id) === String(filters.courseId))?.name
    : null
  const activeSummaryParts = [
    filters.mineOnly ? 'Δικές μου αναλήψεις' : null,
    selectedCourseName,
    filters.reason ? getReasonMeta(filters.reason).label : null,
  ].filter(Boolean)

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

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openFilters}
            aria-label="Φίλτρα αναφορών"
            title="Φίλτρα"
            className={ICON_BTN}
          >
            <SlidersHorizontal className="w-4 h-4" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-brand-600 text-white text-[10px] font-bold tabular-nums shadow-sm">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label="Ανανέωση αναφορών"
            title="Ανανέωση"
            className={ICON_BTN}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            aria-label="Οδηγός ενεργειών"
            title="Οδηγός"
            className={ICON_BTN}
          >
            <BookOpen className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Workflow Status Tabs */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Κατάσταση αναφορών">
          {STATUS_TABS.map((tab) => {
            const active = filters.status === tab.key && !filters.mineOnly
            const badgeVal = tab.countField && counts ? counts[tab.countField] : null
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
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

        {counts && (
          <button
            type="button"
            onClick={handleToggleMine}
            aria-pressed={filters.mineOnly}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all cursor-pointer ${
              filters.mineOnly
                ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                : 'bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-600'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            <span>Δικές μου</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums leading-none ${
                filters.mineOnly
                  ? 'bg-white/20 text-white'
                  : 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
              }`}
            >
              {counts.myClaimedCount}
            </span>
          </button>
        )}
      </div>

      {/* Active secondary filters & total count */}
      <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          {activeSummaryParts.length > 0 && (
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {activeSummaryParts.join(' · ')}
            </span>
          )}
          {!isPending && (
            <span className="tabular-nums">
              {totalElements} {totalElements === 1 ? 'αναφορά' : 'αναφορές'}
            </span>
          )}
        </div>

        {hasSecondaryFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer shrink-0"
          >
            Επαναφορά φίλτρων
          </button>
        )}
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
            {page > 0 && totalPages > 0
              ? 'Δεν υπάρχουν άλλες αναφορές σε αυτή τη σελίδα.'
              : t.reportsPage.emptyText}
          </p>
          {page > 0 && totalPages > 0 && (
            <button
              type="button"
              onClick={() => setPage(Math.max(0, totalPages - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              Μετάβαση στη σελίδα {totalPages}
            </button>
          )}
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

      {/* Reports Filter Modal */}
      <ReportsFilterModal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        courses={courses}
        draft={draft}
        setDraft={setDraft}
        draftFilterCount={draftFilterCount}
        onReset={resetDraftFilters}
        onApply={applyFilters}
      />

      {/* Action Guide Modal */}
      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Οδηγός ενεργειών αναφορών"
        size="md"
      >
        <div className="px-6 py-5 space-y-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
            Τυπική ροή: <span className="text-slate-700 dark:text-slate-200 font-semibold">Ανάληψη</span> →{' '}
            <span className="text-slate-700 dark:text-slate-200 font-semibold">Επεξεργασία</span> ή{' '}
            <span className="text-slate-700 dark:text-slate-200 font-semibold">Απενεργοποίηση</span> →{' '}
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Επίλυση</span>{' '}
            (ή <span className="text-slate-700 dark:text-slate-200 font-semibold">Απόρριψη</span> αν δεν υπάρχει λάθος).
          </p>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {ACTION_GUIDE.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.label} className="flex items-start gap-3.5 py-3.5 first:pt-1 last:pb-1">
                  <span
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${item.iconTone}`}
                    aria-hidden="true"
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </Modal>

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
