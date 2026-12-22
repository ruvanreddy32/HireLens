import { useCallback, useState, useEffect, useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useJobSeekerStore } from '../../store/jobSeekerStore'
import StatusBadge from '../../components/ui/StatusBadge'
import ResumePdfButton from '../../components/ui/ResumePdfButton'
import ApplicationPersonalNote from '../../components/jobseeker/ApplicationPersonalNote'
import { submittedResumeName, toBackendStatus, toUIStatus } from '../../utils/applicationStatus'

// ─── Sub-Components ──────────────────────────────────────────────────────────

function PillarScoreBar({ label, value, color = 'bg-primary' }) {
  const rounded = Math.round(value || 0)
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center text-[11px]">
        <span className="text-secondary font-medium">{label}</span>
        <span className="font-bold text-on-surface">{rounded}%</span>
      </div>
      <div className="w-full bg-surface-container rounded-full h-1.5 overflow-hidden">
        <div
          className={`${color} h-full rounded-full transition-all duration-500`}
          style={{ width: `${rounded}%` }}
        />
      </div>
    </div>
  )
}

// ─── Main Applications Page ──────────────────────────────────────────────────

export default function ApplicationsPage() {
  const { hash } = useLocation()
  const { setPageTitle } = useUIStore()
  const {
    applications,
    resumes,
    loading,
    error,
    successMessage,
    clearError,
    clearSuccess,
    fetchData,
    withdrawApplication,
    savePersonalNote,
  } = useJobSeekerStore()

  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState('ALL')
  const [expandedIds, setExpandedIds] = useState(() => new Set())
  const [withdrawingApp, setWithdrawingApp] = useState(null)
  const [withdrawalReason, setWithdrawalReason] = useState('')
  const [isSubmittingWithdrawal, setIsSubmittingWithdrawal] = useState(false)

  const focusApplication = useCallback((el) => {
    if (el) {
      el.focus({ preventScroll: true })
      el.scrollIntoView({ block: 'start' })
    }
  }, [])

  // Auto-expand when navigating via hash (#application-<id>)
  useEffect(() => {
    if (!hash.startsWith('#application-')) return
    const targetId = hash.slice('#application-'.length)
    if (!targetId) return
    setExpandedIds((prev) => {
      if (prev.has(targetId)) return prev
      const next = new Set(prev)
      next.add(targetId)
      return next
    })
  }, [hash])

  useEffect(() => {
    setPageTitle('Application Pipeline')
    fetchData()
  }, [setPageTitle, fetchData])

  // Auto-poll while any application is still evaluating scores in background
  const hasProcessingApps = applications.some(
    (a) => (a.status || '').toUpperCase() === 'PROCESSING'
  )

  useEffect(() => {
    if (!hasProcessingApps) return
    const timer = setInterval(() => {
      fetchData(true)
    }, 4000)
    return () => clearInterval(timer)
  }, [hasProcessingApps, fetchData])

  // Clear messages after 6s
  useEffect(() => {
    if (error || successMessage) {
      const timer = setTimeout(() => {
        clearError()
        clearSuccess()
      }, 6000)
      return () => clearTimeout(timer)
    }
  }, [error, successMessage, clearError, clearSuccess])

  // Metric counts (computed in a single pass)
  const { totalCount, inReviewCount, shortlistedCount, interviewingCount, withdrawnCount, rejectedCount } = useMemo(() => {
    let inReview = 0
    let shortlisted = 0
    let interviewing = 0
    let withdrawn = 0
    let rejected = 0

    for (const a of applications) {
      const ui = toUIStatus(toBackendStatus(a.status))
      if (ui === 'Interviewing') {
        interviewing++
      } else if (ui === 'Shortlisted') {
        shortlisted++
      } else if (ui === 'Under Review' || ui === 'Applied' || ui === 'Evaluating') {
        inReview++
      } else if (ui === 'Withdrawn') {
        withdrawn++
      } else if (ui === 'Rejected') {
        rejected++
      }
    }

    return {
      totalCount: applications.length,
      inReviewCount: inReview,
      shortlistedCount: shortlisted,
      interviewingCount: interviewing,
      withdrawnCount: withdrawn,
      rejectedCount: rejected,
    }
  }, [applications])

  // Filtered applications memoized
  const filteredApplications = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()

    return applications.filter((app) => {
      const jobTitle = (app.job?.title || 'Engineering Role').toLowerCase()
      const company = (app.job?.company || 'HireLens').toLowerCase()
      const location = (app.job?.location || 'Remote').toLowerCase()
      const noteText = (app.personalNote?.noteText || '').toLowerCase()

      const matchesSearch =
        !q || jobTitle.includes(q) || company.includes(q) || location.includes(q) || noteText.includes(q)
      if (!matchesSearch) return false

      const ui = toUIStatus(toBackendStatus(app.status))
      if (activeTab === 'ACTIVE') {
        return ui === 'Applied' || ui === 'Evaluating' || ui === 'Under Review' || ui === 'Shortlisted' || ui === 'Interviewing'
      }
      if (activeTab === 'SHORTLISTED') {
        return ui === 'Shortlisted'
      }
      if (activeTab === 'INTERVIEWING') {
        return ui === 'Interviewing'
      }
      if (activeTab === 'CLOSED') {
        return ui === 'Rejected' || ui === 'Withdrawn'
      }
      return true
    })
  }, [applications, searchQuery, activeTab])

  const toggleExpand = (appId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(appId)) {
        next.delete(appId)
      } else {
        next.add(appId)
      }
      return next
    })
  }

  // Handle Withdrawal Submission
  const handleConfirmWithdrawal = async () => {
    if (!withdrawingApp) return

    setIsSubmittingWithdrawal(true)

    try {
      await withdrawApplication({
        applicationId: withdrawingApp.id,
        reason: withdrawalReason || 'Withdrawn by applicant',
      })
      setWithdrawingApp(null)
      setWithdrawalReason('')
    } catch {
      // Error surfaced via toast
    } finally {
      setIsSubmittingWithdrawal(false)
    }
  }

  const tabs = [
    { id: 'ALL', label: 'All', count: totalCount },
    { id: 'ACTIVE', label: 'Active', count: inReviewCount + shortlistedCount + interviewingCount },
    { id: 'SHORTLISTED', label: 'Shortlisted', count: shortlistedCount },
    { id: 'INTERVIEWING', label: 'Interviewing', count: interviewingCount },
    { id: 'CLOSED', label: 'Closed', count: withdrawnCount + rejectedCount },
  ]

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto pb-24">
      {/* Notifications */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3.5 rounded-xl flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-red-600">error</span>
            <span className="font-medium">{error}</span>
          </div>
          <button onClick={clearError} className="text-red-500 hover:text-red-800">
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-3.5 rounded-xl flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-emerald-600">check_circle</span>
            <span className="font-medium">{successMessage}</span>
          </div>
          <button onClick={clearSuccess} className="text-emerald-500 hover:text-emerald-800">
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-on-surface tracking-tight">Application Pipeline</h1>
          <p className="text-xs text-on-surface-variant mt-1">
            Track submitted applications, review your resumes, and keep private notes.
          </p>
        </div>

        <Link
          to="/jobs"
          className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 self-start shadow-xs"
        >
          <span className="material-symbols-outlined text-[16px]">search</span>
          Browse More Roles
        </Link>
      </div>

      {/* Clean Underline Tabs & Search Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-outline-variant/70">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'border-primary text-primary'
                    : 'border-transparent text-secondary hover:text-on-surface'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[11px] ${isActive ? 'text-primary/80' : 'text-outline'}`}>
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        <div className="relative w-full sm:w-64 pb-2">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 -mt-1 text-outline text-[16px]">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search role, company, or note..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-outline-variant/70 bg-surface-container-lowest focus:border-primary outline-hidden"
          />
        </div>
      </div>

      {/* Applications Unified Expandable List */}
      {loading && applications.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card text-center py-12 text-on-surface-variant">
          <span className="material-symbols-outlined text-[36px] text-primary animate-spin mb-2">
            progress_activity
          </span>
          <p className="text-xs">Synchronizing application records...</p>
        </div>
      ) : applications.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card text-center py-14 px-6 text-on-surface-variant space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-surface-container flex items-center justify-center mx-auto text-outline">
            <span className="material-symbols-outlined text-[32px]">send</span>
          </div>
          <div>
            <h3 className="text-base font-bold text-on-surface">No submitted applications yet</h3>
            <p className="text-xs text-secondary mt-1 max-w-sm mx-auto">
              Explore open engineering opportunities and apply with your tailored resume variants to track progress here.
            </p>
          </div>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <span>Explore Open Roles</span>
            <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
          </Link>
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card text-center py-12 px-6 text-on-surface-variant space-y-2">
          <p className="text-sm font-semibold text-on-surface">No applications match your filter</p>
          <p className="text-xs text-secondary">Try switching tabs or clearing your search query.</p>
          <button
            type="button"
            onClick={() => {
              setActiveTab('ALL')
              setSearchQuery('')
            }}
            className="px-3.5 py-1.5 rounded-xl border border-outline-variant text-xs font-semibold hover:bg-surface-container transition-colors mt-1"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card divide-y divide-outline-variant/60 overflow-hidden">
          {filteredApplications.map((app) => {
            const jobId = app.job?.id || app.jobId
            const jobTitle = app.job?.title || 'Engineering Role'
            const companyName = app.job?.company || 'HireLens'
            const jobLocation = app.job?.location || 'Remote'
            const workMode = app.job?.workMode || 'HYBRID'
            const appliedDate = app.createdAt
              ? new Date(app.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : 'Recent'

            const uiStatus = toUIStatus(toBackendStatus(app.status))
            const isWithdrawn = uiStatus === 'Withdrawn'
            const isClosed = uiStatus === 'Rejected'
            const isExpanded = expandedIds.has(app.id)
            const hasNote = Boolean(app.personalNote?.noteText)
            const headingId = `application-${app.id}`
            const resumeName = submittedResumeName(app, resumes)

            return (
              <div key={app.id} className="transition-colors">
                {/* Compact Row */}
                <div className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-surface-container-low/40 transition-colors">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2
                        id={headingId}
                        tabIndex={-1}
                        ref={hash === `#${headingId}` ? focusApplication : undefined}
                        className="scroll-mt-20 text-sm font-bold text-on-surface"
                      >
                        <button
                          type="button"
                          onClick={() => toggleExpand(app.id)}
                          className="hover:text-primary transition-colors text-left"
                        >
                          {jobTitle}
                        </button>
                      </h2>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-secondary bg-surface-container px-1.5 py-0.5 rounded">
                        {workMode}
                      </span>
                      {hasNote && (
                        <span
                          title={app.personalNote.noteText}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 rounded"
                        >
                          <span className="material-symbols-outlined text-[12px]">sticky_note_2</span>
                          Note
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-x-2 gap-y-1 text-xs text-secondary flex-wrap">
                      <span className="font-medium text-on-surface-variant">{companyName}</span>
                      <span>·</span>
                      <span>{jobLocation}</span>
                      <span>·</span>
                      <span>{appliedDate}</span>
                      <span>·</span>
                      <ResumePdfButton
                        applicationId={app.id}
                        fileName={resumeName}
                        label={resumeName}
                        className="text-primary hover:underline font-medium inline-flex items-center gap-1 break-all cursor-pointer disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 justify-between md:justify-end">
                    <StatusBadge status={uiStatus} />
                    <button
                      type="button"
                      onClick={() => toggleExpand(app.id)}
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? `Collapse ${jobTitle}` : `Expand ${jobTitle}`}
                      className="w-8 h-8 rounded-lg hover:bg-surface-container text-secondary hover:text-on-surface flex items-center justify-center transition-colors"
                    >
                      <span
                        className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      >
                        expand_more
                      </span>
                    </button>
                  </div>
                </div>

                {/* Expanded Panel */}
                {isExpanded && (
                  <div className="px-5 py-5 bg-surface-container-low/35 border-t border-outline-variant/50 space-y-5">
                    {/* Evaluation Breakdown */}
                    {uiStatus === 'Evaluating' ? (
                      <div className="flex items-center gap-2 text-xs text-amber-800">
                        <span className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span>
                        <span className="font-medium">Calculating your match breakdown...</span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary block">
                          Match Breakdown
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                          <PillarScoreBar label="Skills Match" value={typeof app.skillsScore === 'number' ? app.skillsScore : 0} color="bg-primary" />
                          <PillarScoreBar label="Experience Depth" value={typeof app.experienceScore === 'number' ? app.experienceScore : 0} color="bg-blue-600" />
                          <PillarScoreBar label="Project Rigor" value={typeof app.projectScore === 'number' ? app.projectScore : 0} color="bg-purple-600" />
                          <PillarScoreBar label="Code & Projects" value={typeof app.proofOfWorkScore === 'number' ? app.proofOfWorkScore : 0} color="bg-emerald-600" />
                        </div>
                      </div>
                    )}

                    {/* Private Personal Notes */}
                    <div className="pt-3 border-t border-outline-variant/50">
                      <ApplicationPersonalNote
                        applicationId={app.id}
                        personalNote={app.personalNote}
                        onSave={savePersonalNote}
                      />
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-3 border-t border-outline-variant/50 flex items-center justify-between gap-3 flex-wrap text-xs">
                      <Link
                        to={`/jobs/${jobId}`}
                        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                      >
                        <span>View Job Details</span>
                        <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                      </Link>

                      <div className="flex items-center gap-2">
                        {!isWithdrawn && !isClosed && (
                          <button
                            type="button"
                            onClick={() => setWithdrawingApp(app)}
                            className="px-3 py-1.5 rounded-lg border border-outline-variant hover:border-red-300 hover:bg-red-50 text-secondary hover:text-red-700 font-semibold text-xs transition-colors inline-flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-[14px]">cancel</span>
                            Withdraw Application
                          </button>
                        )}

                        {isWithdrawn && (
                          <span className="text-[11px] text-secondary italic">
                            Withdrawn: {app.withdrawalReason || 'Withdrawn by applicant'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Withdraw Confirmation Modal */}
      {withdrawingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs">
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-6 shadow-2xl border border-outline-variant space-y-4">
            <div className="flex items-center gap-3 text-red-600 pb-2 border-b border-outline-variant/60">
              <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">warning</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface">Withdraw Application</h3>
                <p className="text-xs text-secondary">
                  {withdrawingApp.job?.title || 'Engineering Role'}
                </p>
              </div>
            </div>

            <p className="text-xs text-secondary leading-relaxed">
              Are you sure you want to withdraw your application? This role will be removed from your active submissions.
            </p>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-900 space-y-1">
              <span className="font-bold flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">info</span>
                Withdrawal Notice:
              </span>
              <p>
                Once withdrawn, <strong className="font-bold">you will not be able to re-apply</strong> for this job opening.
              </p>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="block text-xs font-semibold text-secondary uppercase tracking-wider">
                Reason for Withdrawal (Optional)
              </label>
              <select
                value={withdrawalReason}
                onChange={(e) => setWithdrawalReason(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest focus:border-primary outline-hidden"
              >
                <option value="">Prefer not to say</option>
                <option value="Accepted another offer">Accepted another offer</option>
                <option value="Compensation or location mismatch">Compensation or location mismatch</option>
                <option value="Submitted incorrect resume by mistake">Submitted incorrect resume by mistake</option>
                <option value="No longer interested in the role">No longer interested in the role</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="pt-3 border-t border-outline-variant/60 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setWithdrawingApp(null)}
                disabled={isSubmittingWithdrawal}
                className="px-4 py-2 rounded-xl border border-outline-variant text-xs font-semibold hover:bg-surface-container transition-colors"
              >
                Keep Application Active
              </button>
              <button
                type="button"
                onClick={handleConfirmWithdrawal}
                disabled={isSubmittingWithdrawal}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5"
              >
                {isSubmittingWithdrawal ? (
                  <>
                    <span className="material-symbols-outlined text-[14px] animate-spin">progress_activity</span>
                    Withdrawing...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[14px]">check</span>
                    Confirm Withdrawal
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
