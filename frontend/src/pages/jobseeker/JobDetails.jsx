import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useAuthStore } from '../../store/authStore'
import { useJobSeekerStore } from '../../store/jobSeekerStore'
import { api } from '../../services/api'
import { toUIStatus } from '../../utils/applicationStatus'
import { formatSalaryRange, formatWorkMode, formatEmploymentType } from '../../utils/format'

import Card from '../../components/ui/Card'
import RelevanceBadge from '../../components/ui/RelevanceBadge'
import ApplyJobModal from '../../components/jobseeker/ApplyJobModal'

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
    <div className="p-6 space-y-6 max-w-7xl mx-auto pb-24">
      {/* Top Breadcrumb & Share Navigation */}
      <div className="flex items-center justify-between">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          <span>Back to Opportunities</span>
        </Link>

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

      {/* Hero Header Card */}
      <Card className="border border-outline-variant/80 shadow-card bg-gradient-to-r from-surface-container-lowest via-surface-container-lowest to-surface-container-low p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-blue-600 text-on-primary font-bold text-xl flex items-center justify-center shadow-subtle shrink-0">
              {companyInitial}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-bold text-on-surface tracking-tight">{job.title}</h1>
                <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-surface-container text-secondary">
                  {formatWorkMode(job.workMode)}
                </span>
                <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-surface-container text-secondary">
                  {formatEmploymentType(job.employmentType)}
                </span>
                <RelevanceBadge relevance={job.relevance} />
              </div>

              <p className="text-xs text-on-surface-variant font-medium flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-on-surface">{companyName}</span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px] text-outline">location_on</span>
                  {job.location || 'Remote'}
                </span>
                <span>•</span>
                <span className="text-secondary">
                  {jobStatus === 'ACTIVE' ? 'Open for Applications' : jobStatus === 'PAUSED' ? 'Applications Paused' : 'Closed'}
                </span>
              </p>
            </div>
          </div>

          {/* Primary Action Button */}
          <div className="shrink-0 flex items-center gap-3">
            {hasApplied ? (
              <div className="flex items-center gap-2.5 bg-surface-container-low border border-outline-variant rounded-xl px-4 py-2.5 shadow-subtle">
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
                    : 'bg-primary hover:opacity-90 text-on-primary shadow-card hover:shadow-card-hover active:scale-[0.98]'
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
      </Card>

      {/* Requisition Key Specifications Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 border border-outline-variant/70 shadow-subtle flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">payments</span>
          </div>
          <div>
            <span className="text-[11px] font-medium text-secondary block">Compensation</span>
            <span className="text-xs font-bold text-on-surface">{salaryString}</span>
          </div>
        </Card>

        <Card className="p-4 border border-outline-variant/70 shadow-subtle flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">work_history</span>
          </div>
          <div>
            <span className="text-[11px] font-medium text-secondary block">Experience Required</span>
            <span className="text-xs font-bold text-on-surface">
              {job.maxExperience
                ? `${job.minExperience || 0}–${job.maxExperience} Years`
                : `${job.minExperience || 0}+ Years`}
            </span>
          </div>
        </Card>

        <Card className="p-4 border border-outline-variant/70 shadow-subtle flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">apartment</span>
          </div>
          <div>
            <span className="text-[11px] font-medium text-secondary block">Work Arrangement</span>
            <span className="text-xs font-bold text-on-surface">{formatWorkMode(job.workMode)}</span>
          </div>
        </Card>

        <Card className="p-4 border border-outline-variant/70 shadow-subtle flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">school</span>
          </div>
          <div>
            <span className="text-[11px] font-medium text-secondary block">Education</span>
            <span className="text-xs font-bold text-on-surface truncate">
              {job.education || 'Not specified'}
            </span>
          </div>
        </Card>
      </div>

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (8 cols): Job Description & Skills */}
        <div className="lg:col-span-8 space-y-6">
          {/* Detailed Job Description */}
          <Card className="p-6 space-y-4 border border-outline-variant/70 shadow-card">
            <div className="flex items-center gap-2 pb-3 border-b border-outline-variant/60">
              <span className="material-symbols-outlined text-primary text-[20px]">description</span>
              <h2 className="text-base font-bold text-on-surface">Role Overview &amp; Responsibilities</h2>
            </div>

            <div className="text-xs leading-relaxed text-on-surface-variant space-y-3.5 whitespace-pre-line font-normal">
              {job.description ? (
                job.description
              ) : (
                <p className="text-secondary italic">No detailed description provided for this role.</p>
              )}
            </div>
          </Card>

          {/* Technical Requirements & Skill Compatibility */}
          <Card className="p-6 space-y-5 border border-outline-variant/70 shadow-card">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/60">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">code</span>
                <h2 className="text-base font-bold text-on-surface">Skills</h2>
              </div>
              <span className="text-[11px] font-semibold text-secondary">
                Matched against your uploaded resumes
              </span>
            </div>

            {/* Mandatory Required Skills */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-on-surface uppercase tracking-wider block">
                Required Core Skills
              </span>
              <div className="flex flex-wrap gap-2">
                {requiredSkills.map((skill) => {
                  const isPossessed = matchedRequiredSkillSet.has(String(skill).toLowerCase().trim())

                  return (
                    <div
                      key={skill}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all ${
                        isPossessed
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200/90 shadow-2xs'
                          : 'bg-surface-container-low text-secondary border-outline-variant/70'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        {isPossessed ? 'check_circle' : 'radio_button_unchecked'}
                      </span>
                      <span>{skill}</span>
                      {isPossessed && (
                        <span className="text-[9px] uppercase font-bold text-emerald-700 bg-emerald-100/70 px-1 py-0.2 rounded">
                          Matched
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Preferred / Bonus Skills */}
            <div className="space-y-2 pt-2 border-t border-outline-variant/50">
              <span className="text-xs font-bold text-on-surface uppercase tracking-wider block">
                Preferred Qualifications &amp; Nice-to-Haves
              </span>
              <div className="flex flex-wrap gap-2">
                {preferredSkills.map((skill) => (
                  <span
                    key={skill}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-surface-container text-secondary border border-outline-variant/60"
                  >
                    +{skill}
                  </span>
                ))}
              </div>
            </div>
          </Card>

          {/* Immutable Application Policy Callout */}
          <div className="bg-gradient-to-r from-blue-50/80 via-surface-container-lowest to-indigo-50/60 border border-blue-200/80 rounded-2xl p-4 shadow-subtle flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 text-primary flex items-center justify-center shrink-0 mt-0.5">
              <span className="material-symbols-outlined text-[18px]">gavel</span>
            </div>
            <div className="space-y-1 text-xs">
              <div className="font-bold text-on-surface flex items-center gap-2">
                <span>Application Submission Policy</span>
                <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-blue-100 text-primary">
                  One-time submission
                </span>
              </div>
              <p className="text-secondary leading-relaxed">
                To ensure a consistent and fair review process, you can submit one tailored resume per job opening. Make sure your chosen resume accurately reflects your relevant experience.
              </p>
            </div>
          </div>
        </div>

        {/* Right Column (4 cols): Smart Resume Fit & Telemetry */}
        <div className="lg:col-span-4 space-y-6">
          {/* Smart Variant Fit Card */}
          <Card className="p-5 space-y-4 border border-outline-variant/70 shadow-card">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-outline-variant/60">
              <div>
                <h2 className="text-sm font-bold text-on-surface">Your Resume Compatibility</h2>
                <p className="text-[11px] text-secondary font-medium">How your resumes align with this role</p>
              </div>
              <RelevanceBadge relevance={job.relevance} />
            </div>

            {resumes.length === 0 ? (
              <div className="text-center py-4 space-y-2">
                <p className="text-xs text-secondary">No resumes found in your profile.</p>
                <Link
                  to="/resume"
                  className="inline-block px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
                >
                  Upload a Resume
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {resumeCompatibilityList.map((variant) => {
                  const parseStatus = String(variant.parseStatus || '').toUpperCase()
                  const isReady = parseStatus === 'COMPLETED'

                  return (
                    <div
                      key={variant.id}
                      className={`p-3 rounded-xl border transition-all ${
                        variant.isBestFit
                          ? 'border-emerald-300 bg-emerald-50/40 shadow-xs'
                          : 'border-outline-variant/70 bg-surface-container-lowest'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-on-surface truncate">
                              {variant.title}
                            </span>
                            {variant.isBestFit && isReady && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-0.5">
                                <span className="material-symbols-outlined text-[11px]">auto_awesome</span>
                                Best Fit
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-secondary truncate mt-0.5">
                            {isReady ? (
                              <>
                                Matches {variant.matchedCount} of {variant.totalRequired} required skills
                                {job.minExperience > 0 && (
                                  <> • {variant.meetsExperience ? `Meets ${job.minExperience}+ yrs` : `Requires ${job.minExperience}+ yrs`}</>
                                )}
                              </>
                            ) : (
                              parseStatus === 'PROCESSING' ? 'Parsing resume...' : 'Parsing unavailable'
                            )}
                          </p>
                        </div>

                        <div className="shrink-0">
                          <RelevanceBadge relevance={variant} />
                        </div>
                      </div>
                    </div>
                  )
                })}

                {!hasApplied && jobStatus === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => handleOpenApplyModal(true)}
                    className="w-full mt-2 py-2.5 px-4 rounded-xl bg-primary hover:opacity-90 text-on-primary text-xs font-bold shadow-xs transition-opacity flex items-center justify-center gap-1.5"
                  >
                    <span>Apply with {bestVariant?.title ? 'Recommended' : 'Resume'}</span>
                    <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                  </button>
                )}
              </div>
            )}
          </Card>

          {/* Hiring Process & Role Status */}
          <Card className="p-5 space-y-3.5 border border-outline-variant/70 shadow-card">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-outline-variant/50">
              <h2 className="text-sm font-bold text-on-surface">What Happens Next</h2>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  jobStatus === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {jobStatus === 'ACTIVE' ? 'Accepting Applications' : jobStatus === 'PAUSED' ? 'Paused' : 'Closed'}
              </span>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-50 text-primary font-bold text-[11px] flex items-center justify-center shrink-0">
                  1
                </div>
                <div>
                  <span className="font-bold text-on-surface block">Instant Fit Analysis</span>
                  <span className="text-secondary text-[11px]">
                    Your profile is matched against required skills and experience upon submission.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-50 text-primary font-bold text-[11px] flex items-center justify-center shrink-0">
                  2
                </div>
                <div>
                  <span className="font-bold text-on-surface block">Recruiter Review</span>
                  <span className="text-secondary text-[11px]">
                    The hiring team reviews your projects, work experience, and profile.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-50 text-primary font-bold text-[11px] flex items-center justify-center shrink-0">
                  3
                </div>
                <div>
                  <span className="font-bold text-on-surface block">Shortlist &amp; Interviews</span>
                  <span className="text-secondary text-[11px]">
                    Shortlisted candidates move forward to technical interviews with the hiring team.
                  </span>
                </div>
              </div>
            </div>
          </Card>
        </div>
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
