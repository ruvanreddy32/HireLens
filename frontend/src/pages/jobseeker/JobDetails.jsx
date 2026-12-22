import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useAuthStore } from '../../store/authStore'
import { useJobSeekerStore } from '../../store/jobSeekerStore'
import { api } from '../../services/api'
import { toUIStatus } from '../../utils/applicationStatus'
import { formatSalaryRange, formatWorkMode, formatEmploymentType } from '../../utils/format'

import RelevanceBadge from '../../components/ui/RelevanceBadge'
import ApplyJobModal from '../../components/jobseeker/ApplyJobModal'
import SaveJobButton from '../../components/jobseeker/SaveJobButton'

export default function JobDetails() {
  const { id } = useParams()
  const { setPageTitle } = useUIStore()
  const { role } = useAuthStore()
  const {
    activeJobs,
    resumes,
    maxResumes,
    hasAppliedToJob,
    getApplicationForJob,
    applyToJob,
    applyingJobId,
    fetchData,
  } = useJobSeekerStore()

  const [fetchedJob, setFetchedJob] = useState(null)
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)

  // Apply Modal States
  const [applyModalOpen, setApplyModalOpen] = useState(false)
  const [quickConfirmApply, setQuickConfirmApply] = useState(false)

  const cachedJob = activeJobs.find((j) => j.id === id) || null
  const job = cachedJob || fetchedJob

  // Initial load
  useEffect(() => {
    setPageTitle('Job Details')
    fetchData()

    let cancelled = false
    async function loadJobDetails() {
      if (cachedJob) {
        setLoading(false)
        return
      }
      setLoading(true)
      setFetchError(null)
      try {
        const data = await api.getJobById(id)
        if (!cancelled) setFetchedJob(data)
      } catch (err) {
        if (!cancelled) setFetchError(err.message || 'Unable to load job details')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadJobDetails()
    return () => {
      cancelled = true
    }
  }, [id, setPageTitle, fetchData]) // eslint-disable-line react-hooks/exhaustive-deps

  // Update page title when job loads
  useEffect(() => {
    if (job?.title) {
      setPageTitle(job.title)
    }
  }, [job, setPageTitle])

  const relevanceMap = new Map(
    (job?.relevance?.perResume || []).map((entry, idx) => [entry.resumeId, { ...entry, rankIndex: idx }])
  )

  const resumeCompatibilityList =
    job && resumes.length > 0
      ? [...resumes]
          .map((r) => {
            const rel = relevanceMap.get(r.id)
            return {
              ...r,
              tier: rel?.tier || 'UNRATED',
              label: rel?.label || null,
              matchedCount: rel?.matchedCount ?? 0,
              totalRequired: rel?.totalRequired ?? (job.requiredSkills?.length || 0),
              meetsExperience: rel?.meetsExperience ?? false,
              isBestFit: Boolean(rel?.isBestFit) || r.id === job.relevance?.bestResumeId,
              rankIndex: rel?.rankIndex ?? 999,
            }
          })
          .sort((a, b) => a.rankIndex - b.rankIndex)
      : []

  const bestVariant = resumeCompatibilityList[0] || null

  const hasApplied = job ? hasAppliedToJob(job.id) : false
  const application = job ? getApplicationForJob(job.id) : null

  const matchedRequiredSkillSet = new Set(
    (job?.relevance?.matchedSkills || []).map((s) => String(s).toLowerCase().trim())
  )

  const handleOpenApplyModal = (useQuickConfirm = false) => {
    if (hasApplied) return
    setQuickConfirmApply(Boolean(useQuickConfirm))
    setApplyModalOpen(true)
  }

  // Loading State
  if (loading) {
    return (
      <div className="p-8 max-w-7xl mx-auto flex flex-col items-center justify-center min-h-[50vh] text-center space-y-3">
        <span className="material-symbols-outlined text-[36px] text-primary animate-spin">
          progress_activity
        </span>
        <p className="text-sm font-semibold text-on-surface">Loading job specifications...</p>
        <p className="text-xs text-secondary">Checking requirements and match criteria.</p>
      </div>
    )
  }

  // Error State
  if (fetchError || !job) {
    return (
      <div className="p-8 max-w-xl mx-auto my-12 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto border border-red-200">
          <span className="material-symbols-outlined text-[32px]">error</span>
        </div>
        <div>
          <h2 className="text-lg font-bold text-on-surface">Job Not Found</h2>
          <p className="text-xs text-secondary mt-1">
            {fetchError || 'The requested job could not be located or is no longer active.'}
          </p>
        </div>
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          Return to Job Board
        </Link>
      </div>
    )
  }

  // Format currency and attributes
  const salaryString = formatSalaryRange(job.minSalary, job.maxSalary, 'Competitive')
  const jobStatus = job.status || (job.isActive ? 'ACTIVE' : 'PAUSED')

  const requiredSkills = Array.isArray(job.requiredSkills) ? job.requiredSkills : []
  const preferredSkills = Array.isArray(job.preferredSkills) ? job.preferredSkills : []

  const companyInitial = (job.company?.[0] || job.title?.[0] || 'H').toUpperCase()
  const companyName = job.company || 'HireLens Partner'

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 max-w-5xl mx-auto pb-24">
      {/* Top Breadcrumb & Action Navigation */}
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          <span>Back to Opportunities</span>
        </Link>

        {role === 'job_seeker' && <SaveJobButton job={job} />}
        {role === 'recruiter' && (
          <Link
            to={`/recruiter/jobs/${job.id}/candidates`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/20 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">group</span>
            <span>View Applicants</span>
          </Link>
        )}
      </div>

      {/* Unified Job Details Sheet */}
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card overflow-hidden">
        {/* Header Band */}
        <header className="p-6 sm:p-8 border-b border-outline-variant/60 bg-gradient-to-r from-surface-container-lowest via-surface-container-lowest to-surface-container-low/60">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-blue-600 text-on-primary font-bold text-xl flex items-center justify-center shadow-subtle shrink-0">
                {companyInitial}
              </div>
              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-2xl sm:text-[26px] font-bold text-on-surface tracking-tight leading-tight">
                    {job.title}
                  </h1>
                  <RelevanceBadge relevance={job.relevance} />
                </div>

                <div className="text-xs text-on-surface-variant font-medium flex items-center gap-x-2 gap-y-1 flex-wrap">
                  <span className="font-semibold text-on-surface">{companyName}</span>
                  <span className="text-outline">•</span>
                  <span className="inline-flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px] text-outline">location_on</span>
                    {job.location || 'Remote'}
                  </span>
                  <span className="text-outline">•</span>
                  <span className="text-secondary">{formatEmploymentType(job.employmentType)}</span>
                  <span className="text-outline">•</span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold ${
                      jobStatus === 'ACTIVE'
                        ? 'text-emerald-700'
                        : jobStatus === 'PAUSED'
                        ? 'text-amber-700'
                        : 'text-secondary'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        jobStatus === 'ACTIVE'
                          ? 'bg-emerald-500'
                          : jobStatus === 'PAUSED'
                          ? 'bg-amber-500'
                          : 'bg-outline'
                      }`}
                    />
                    {jobStatus === 'ACTIVE'
                      ? 'Open for Applications'
                      : jobStatus === 'PAUSED'
                      ? 'Applications Paused'
                      : 'Closed'}
                  </span>
                </div>
              </div>
            </div>

            {/* Primary Action Button */}
            <div className="shrink-0 flex items-center gap-3">
              {hasApplied ? (
                <div className="flex items-center gap-2.5 bg-surface-container-low border border-outline-variant/80 rounded-xl px-4 py-2.5">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[18px]">check_circle</span>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-on-surface block">
                      {application?.status ? toUIStatus(application.status) : 'Application Submitted'}
                    </span>
                    <p className="text-[11px] text-secondary font-medium">
                      One application allowed per role
                    </p>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOpenApplyModal(false)}
                  disabled={jobStatus !== 'ACTIVE'}
                  className={`px-6 py-3 rounded-xl font-bold text-xs flex items-center gap-2 transition-all ${
                    jobStatus !== 'ACTIVE'
                      ? 'bg-surface-container text-outline cursor-not-allowed'
                      : 'bg-primary hover:opacity-90 text-on-primary shadow-subtle hover:shadow-card active:scale-[0.98]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {jobStatus === 'ACTIVE' ? 'send' : 'pause_circle'}
                  </span>
                  <span>
                    {jobStatus === 'ACTIVE'
                      ? 'Apply for Job'
                      : jobStatus === 'PAUSED'
                      ? 'Applications Paused'
                      : 'Position Closed'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Unified Horizontal Specifications Bar */}
        <section
          aria-label="Job specifications"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-b border-outline-variant/60 bg-surface-container-low/40"
        >
          <div className="min-w-0 px-6 py-4 flex items-start gap-3 border-b sm:border-r lg:border-b-0 border-outline-variant/60">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[19px]">payments</span>
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary block">
                Compensation
              </span>
              <span className="text-sm font-bold text-on-surface block leading-snug break-words">
                {salaryString}
              </span>
            </div>
          </div>

          <div className="min-w-0 px-6 py-4 flex items-start gap-3 border-b lg:border-b-0 lg:border-r border-outline-variant/60">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[19px]">work_history</span>
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary block">
                Experience
              </span>
              <span className="text-sm font-bold text-on-surface block leading-snug break-words">
                {job.maxExperience
                  ? `${job.minExperience || 0}–${job.maxExperience} Years`
                  : `${job.minExperience || 0}+ Years`}
              </span>
            </div>
          </div>

          <div className="min-w-0 px-6 py-4 flex items-start gap-3 border-b sm:border-b-0 sm:border-r border-outline-variant/60">
            <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[19px]">apartment</span>
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary block">
                Work Mode
              </span>
              <span className="text-sm font-bold text-on-surface block leading-snug break-words">
                {formatWorkMode(job.workMode)}
              </span>
            </div>
          </div>

          <div className="min-w-0 px-6 py-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[19px]">school</span>
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary block">
                Education
              </span>
              <span className="text-sm font-bold text-on-surface block leading-snug break-words">
                {job.education || 'Not specified'}
              </span>
            </div>
          </div>
        </section>

        {/* Role Overview & Responsibilities */}
        <section className="p-6 sm:p-8 border-b border-outline-variant/60 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
          <div className="md:col-span-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[19px]">description</span>
              <h2 className="text-sm font-bold text-on-surface">Role Overview</h2>
            </div>
          </div>

          <div className="md:col-span-9">
            <div className="text-sm leading-7 text-on-surface-variant whitespace-pre-line font-normal max-w-prose">
              {job.description ? (
                job.description
              ) : (
                <p className="text-secondary italic">No detailed description provided for this role.</p>
              )}
            </div>
          </div>
        </section>

        {/* Skills */}
        <section className="p-6 sm:p-8 border-b border-outline-variant/60 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
          <div className="md:col-span-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[19px]">code</span>
              <h2 className="text-sm font-bold text-on-surface">Skills</h2>
            </div>
          </div>

          <div className="md:col-span-9 space-y-5">
            {/* Required Core Skills */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-on-surface uppercase tracking-wider block">
                Required Core Skills
              </span>
              {requiredSkills.length > 0 ? (
                <ul className="flex flex-wrap gap-x-5 gap-y-2">
                  {requiredSkills.map((skill) => {
                    const isPossessed = matchedRequiredSkillSet.has(String(skill).toLowerCase().trim())

                    return (
                      <li
                        key={skill}
                        className={`inline-flex items-center gap-1.5 text-sm ${
                          isPossessed
                            ? 'font-medium text-on-surface'
                            : 'font-normal text-secondary'
                        }`}
                      >
                        <span
                          className={`material-symbols-outlined text-[15px] ${
                            isPossessed ? 'text-emerald-600' : 'text-outline'
                          }`}
                        >
                          {isPossessed ? 'check_circle' : 'radio_button_unchecked'}
                        </span>
                        <span>{skill}</span>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="text-sm text-secondary italic">No required skills listed.</p>
              )}
            </div>

            {/* Preferred / Bonus Skills */}
            {preferredSkills.length > 0 && (
              <div className="space-y-2 pt-4 border-t border-outline-variant/50">
                <span className="text-[11px] font-bold text-on-surface uppercase tracking-wider block">
                  Preferred Qualifications &amp; Nice-to-Haves
                </span>
                <p className="text-sm text-secondary leading-relaxed">
                  {preferredSkills.join(' · ')}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Your Resume Compatibility */}
        <section className="p-6 sm:p-8 border-b border-outline-variant/60 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
          <div className="md:col-span-3 space-y-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[19px]">assignment_ind</span>
              <h2 className="text-sm font-bold text-on-surface">Resume Fit</h2>
            </div>
            <div>
              <RelevanceBadge relevance={job.relevance} />
            </div>
          </div>

          <div className="md:col-span-9 space-y-4">
            {resumes.length === 0 ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 px-5 rounded-xl border border-dashed border-outline-variant bg-surface-container-low/40">
                <p className="text-xs text-secondary">No resumes found in your profile yet.</p>
                <Link
                  to="/resume"
                  className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity shrink-0"
                >
                  Upload a Resume
                </Link>
              </div>
            ) : (
              <>
                <div className="divide-y divide-outline-variant/60 border border-outline-variant/70 rounded-xl overflow-hidden">
                  {resumeCompatibilityList.map((variant) => {
                    const parseStatus = String(variant.parseStatus || '').toUpperCase()
                    const isReady = parseStatus === 'COMPLETED'

                    return (
                      <div
                        key={variant.id}
                        className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                          variant.isBestFit
                            ? 'bg-emerald-50/45'
                            : 'bg-surface-container-lowest hover:bg-surface-container-low/40'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-on-surface truncate">
                              {variant.title}
                            </span>
                            {variant.isBestFit && isReady && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 inline-flex items-center gap-0.5">
                                <span className="material-symbols-outlined text-[11px]">auto_awesome</span>
                                Best Fit
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-secondary">
                            {isReady ? (
                              <>
                                Matches {variant.matchedCount} of {variant.totalRequired} required skills
                                {job.minExperience > 0 && (
                                  <>
                                    {' '}
                                    •{' '}
                                    {variant.meetsExperience
                                      ? `Meets ${job.minExperience}+ yrs`
                                      : `Requires ${job.minExperience}+ yrs`}
                                  </>
                                )}
                              </>
                            ) : parseStatus === 'PROCESSING' ? (
                              'Parsing resume...'
                            ) : (
                              'Parsing unavailable'
                            )}
                          </p>
                        </div>

                        <div className="shrink-0">
                          <RelevanceBadge relevance={variant} />
                        </div>
                      </div>
                    )
                  })}
                </div>

                {!hasApplied && jobStatus === 'ACTIVE' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleOpenApplyModal(true)}
                      className="py-2.5 px-5 rounded-xl bg-primary hover:opacity-90 text-on-primary text-xs font-bold shadow-subtle transition-opacity inline-flex items-center gap-1.5"
                    >
                      <span>Apply with {bestVariant?.title ? 'Recommended' : 'Resume'}</span>
                      <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Application Submission Policy Footer Band */}
        <footer className="px-6 sm:px-8 py-5 bg-surface-container-low/50 flex items-start sm:items-center gap-3.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]">gavel</span>
          </div>
          <div className="space-y-0.5 text-xs">
            <div className="font-bold text-on-surface flex items-center gap-2 flex-wrap">
              <span>Application Submission Policy</span>
              <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-blue-100/80 text-primary">
                One-time submission
              </span>
            </div>
            <p className="text-secondary leading-relaxed">
              To ensure a consistent and fair review process, you can submit one tailored resume per job opening. Make sure your chosen resume accurately reflects your relevant experience.
            </p>
          </div>
        </footer>
      </div>

      {/* Shared Apply Modal */}
      {applyModalOpen && (
        <ApplyJobModal
          job={job}
          resumes={resumes}
          maxResumes={maxResumes}
          initialResumeId={bestVariant?.id || null}
          quickConfirm={quickConfirmApply}
          applyToJob={applyToJob}
          applyingJobId={applyingJobId}
          onClose={() => setApplyModalOpen(false)}
        />
      )}
    </div>
  )
}
