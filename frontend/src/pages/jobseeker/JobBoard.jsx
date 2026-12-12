import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useJobSeekerStore } from '../../store/jobSeekerStore'
import Card from '../../components/ui/Card'
import RelevanceBadge from '../../components/ui/RelevanceBadge'
import ApplyJobModal from '../../components/jobseeker/ApplyJobModal'
import { toUIStatus } from '../../utils/applicationStatus'
import { formatSalaryRange, formatWorkMode, formatEmploymentType } from '../../utils/format'

export default function JobBoard() {
  const { setPageTitle } = useUIStore()
  const {
    activeJobs,
    resumes,
    maxResumes,
    loading,
    applyingJobId,
    error,
    successMessage,
    clearError,
    clearSuccess,
    fetchData,
    applyToJob,
    hasAppliedToJob,
    getApplicationForJob,
  } = useJobSeekerStore()

  const [searchTerm, setSearchTerm] = useState('')
  const [workModeFilter, setWorkModeFilter] = useState('ALL')
  const [relevantOnly, setRelevantOnly] = useState(false)
  const [sortBy, setSortBy] = useState('RELEVANT')
  const [selectedJobForModal, setSelectedJobForModal] = useState(null)

  useEffect(() => {
    setPageTitle('Explore Job Opportunities')
    fetchData()
  }, [setPageTitle, fetchData])

  // Filter & optionally re-sort active jobs (backend already returns Most Relevant order)
  const filteredJobs = useMemo(() => {
    const list = activeJobs.filter((job) => {
      if (workModeFilter !== 'ALL' && String(job.workMode || '').toUpperCase() !== workModeFilter) {
        return false
      }
      if (relevantOnly) {
        const tier = job.relevance?.tier
        if (tier !== 'HIGHLY_RELEVANT' && tier !== 'RELEVANT') return false
      }
      if (searchTerm) {
        const q = searchTerm.toLowerCase().trim()
        const titleMatch = job.title?.toLowerCase().includes(q)
        const locMatch = job.location?.toLowerCase().includes(q)
        const skillsMatch = (job.requiredSkills || []).some((s) => s.toLowerCase().includes(q))
        return titleMatch || locMatch || skillsMatch
      }
      return true
    })

    if (sortBy === 'NEWEST') {
      return [...list].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    }
    if (sortBy === 'SALARY') {
      return [...list].sort((a, b) => (b.maxSalary || 0) - (a.maxSalary || 0))
    }

    return list
  }, [activeJobs, workModeFilter, relevantOnly, searchTerm, sortBy])

  const handleOpenApplyModal = (job) => {
    if (hasAppliedToJob(job.id)) {
      return
    }
    setSelectedJobForModal(job)
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto pb-24">
      {/* Toast Feedbacks */}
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

      {/* Header and Resume Hub Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-on-surface tracking-tight">Active Opportunities</h1>
          <p className="text-xs text-on-surface-variant mt-1">
            Browse all active roles. Openings relevant to your parsed skills and experience are highlighted at the top.
          </p>
        </div>

        {/* Quick Resume Manager Link & Status */}
        <Link
          to="/resume"
          className="bg-surface-container-lowest border border-outline-variant/80 hover:border-primary/50 transition-colors rounded-xl px-3.5 py-2 flex items-center gap-3 shadow-subtle group"
        >
          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[18px]">folder_shared</span>
          </div>
          <div className="text-xs">
            <span className="font-semibold text-on-surface group-hover:text-primary transition-colors block leading-tight">
              Resume Manager
            </span>
            <span className="text-[11px] text-secondary">
              {resumes.length} of {maxResumes} resumes ready
            </span>
          </div>
          <span className="material-symbols-outlined text-[16px] text-secondary group-hover:translate-x-0.5 transition-transform">
            arrow_forward
          </span>
        </Link>
      </div>

      {/* Search & WorkMode Filter Bar */}
      <div className="bg-surface-container-lowest border border-outline-variant/70 rounded-2xl p-3 shadow-subtle flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]">
            search
          </span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by role title, skill, or location..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-outline-variant/60 bg-surface-container-low focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors"
          />
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0 justify-between md:justify-end flex-wrap">
          {/* Work Mode & Relevance Toggle Pills */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {['ALL', 'REMOTE', 'HYBRID', 'ONSITE'].map((mode) => (
              <button
                key={mode}
                onClick={() => setWorkModeFilter(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  workModeFilter === mode
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'bg-surface-container hover:bg-surface-container-high text-secondary'
                }`}
              >
                {mode === 'ALL' ? 'All Modes' : mode}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setRelevantOnly((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1 border ${
                relevantOnly
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-xs'
                  : 'bg-surface-container hover:bg-surface-container-high border-transparent text-secondary'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]">auto_awesome</span>
              <span>Relevant Only</span>
            </button>
          </div>

          {/* Sort By Dropdown */}
          <div className="flex items-center gap-1.5 shrink-0 pl-1 border-l border-outline-variant/60">
            <span className="text-[11px] font-semibold text-secondary hidden sm:inline">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface-container hover:bg-surface-container-high border border-outline-variant/60 text-on-surface outline-hidden cursor-pointer"
            >
              <option value="RELEVANT">Most Relevant</option>
              <option value="NEWEST">Newest</option>
              <option value="SALARY">Top Salary</option>
            </select>
          </div>
        </div>
      </div>

      {/* Jobs Listing */}
      {loading && activeJobs.length === 0 ? (
        <Card className="text-center py-12 text-on-surface-variant border border-outline-variant/60">
          <span className="material-symbols-outlined text-[36px] text-primary animate-spin mb-2">
            progress_activity
          </span>
          <p className="text-xs">Loading open jobs...</p>
        </Card>
      ) : filteredJobs.length === 0 ? (
        <Card className="text-center py-12 text-on-surface-variant border border-outline-variant/60">
          <span className="material-symbols-outlined text-[48px] text-outline mb-2">work_off</span>
          <h3 className="text-base font-bold text-on-surface">No open jobs found</h3>
          <p className="text-xs text-secondary mt-1">Try adjusting your search criteria or work mode filter.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredJobs.map((job) => {
            const existingApp = getApplicationForJob(job.id)
            const hasApplied = Boolean(existingApp) || hasAppliedToJob(job.id)
            const existingStatusLabel = existingApp?.status ? toUIStatus(existingApp.status) : 'Applied'
            const isSubmitting = applyingJobId === job.id
            const relevance = job.relevance || null

            return (
              <Card
                key={job.id}
                className={`border transition-all duration-200 ${
                  hasApplied
                    ? 'border-blue-200/80 bg-gradient-to-r from-blue-50/30 via-surface-container-lowest to-surface-container-lowest shadow-subtle'
                    : 'border-outline-variant/70 hover:border-primary/40 shadow-card hover:shadow-card-hover'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Job Details */}
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-base font-bold text-on-surface">
                        <Link to={`/jobs/${job.id}`} className="hover:text-primary transition-colors">
                          {job.title}
                        </Link>
                      </h2>
                      <RelevanceBadge relevance={relevance} />
                      {relevance?.tier && relevance.tier !== 'UNRATED' && relevance.matchedCount > 0 && (
                        <span className="text-[11px] font-semibold text-secondary">
                          {relevance.matchedCount}/{relevance.totalRequired} skills
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-surface-container text-secondary">
                        {formatWorkMode(job.workMode)}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-surface-container text-secondary">
                        {formatEmploymentType(job.employmentType)}
                      </span>
                      {hasApplied && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-primary border border-blue-200 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[12px]">check_circle</span>
                          {existingStatusLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-on-surface-variant flex-wrap font-medium">
                      <span className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-[15px] text-outline">location_on</span>
                        {job.location || 'Remote'}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-[15px] text-outline">work_history</span>
                        {job.maxExperience
                          ? `${job.minExperience || 0}–${job.maxExperience} yrs experience`
                          : `${job.minExperience || 0}+ yrs experience`}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1 font-semibold text-on-surface">
                        <span className="material-symbols-outlined text-[15px] text-outline">payments</span>
                        {formatSalaryRange(job.minSalary, job.maxSalary, 'Competitive')}
                      </span>
                    </div>

                    {/* Required Skills Chips */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(job.requiredSkills || []).map((skill, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded text-[11px] bg-blue-50/70 border border-blue-100 text-primary font-medium"
                        >
                          {skill}
                        </span>
                      ))}
                      {(job.preferredSkills || []).slice(0, 3).map((pref, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded text-[11px] bg-surface-container text-secondary"
                        >
                          +{pref}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Actions / Submission Status Box */}
                  <div className="shrink-0 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end justify-center gap-2 border-t lg:border-t-0 pt-3 lg:pt-0 border-outline-variant/60">
                    {hasApplied ? (
                      <div className="text-right space-y-1">
                        <Link
                          to="/applications"
                          className="px-4 py-2 rounded-xl bg-surface-container-low text-on-surface border border-outline-variant font-bold text-xs inline-flex items-center gap-1.5 hover:bg-surface-container transition-colors shadow-xs"
                          title="View or manage your application in My Applications"
                        >
                          <span className="material-symbols-outlined text-[16px] text-primary">check_circle</span>
                          {existingStatusLabel}
                        </Link>
                        <p className="text-[10px] text-secondary font-medium max-w-[200px] leading-tight">
                          You can submit one application per role.
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/jobs/${job.id}`}
                          className="px-3.5 py-2 rounded-xl border border-outline-variant/80 hover:bg-surface-container text-secondary hover:text-on-surface font-semibold text-xs transition-colors"
                        >
                          Details
                        </Link>
                        <button
                          onClick={() => handleOpenApplyModal(job)}
                          disabled={isSubmitting}
                          className="px-4 py-2 rounded-xl bg-primary text-on-primary font-semibold text-xs hover:opacity-90 active:scale-95 transition-all shadow-subtle flex items-center gap-1.5"
                        >
                          {isSubmitting ? (
                            <>
                              <span className="material-symbols-outlined text-[16px] animate-spin">
                                progress_activity
                              </span>
                              Submitting...
                            </>
                          ) : (
                            <>
                              <span className="material-symbols-outlined text-[16px]">send</span>
                              Apply Now
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <ApplyJobModal
        job={selectedJobForModal}
        resumes={resumes}
        maxResumes={maxResumes}
        applyToJob={applyToJob}
        applyingJobId={applyingJobId}
        onClose={() => setSelectedJobForModal(null)}
      />
    </div>
  )
}
