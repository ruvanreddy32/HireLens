import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useRecruiterStore } from '../../store/recruiterStore'

export default function RecruiterDashboard() {
  const { setPageTitle } = useUIStore()
  const navigate = useNavigate()
  const {
    jobs,
    setSelectedJobId,
    toggleJobStatus,
    fetchRecruiterData,
    loading,
    error,
  } = useRecruiterStore()

  useEffect(() => {
    setPageTitle('Recruiter Dashboard')
    fetchRecruiterData()
  }, [setPageTitle, fetchRecruiterData])

  // Aggregate stats
  const publishedJobs = jobs.filter((j) => j.status !== 'DRAFT')
  const draftJobs = jobs.filter((j) => j.status === 'DRAFT')
  const activeJobs = publishedJobs.filter((j) => j.isActive)
  const totalApplicants = publishedJobs.reduce((sum, j) => sum + (j.applicantsTotal || 0), 0)
  const totalUnderReview = publishedJobs.reduce((sum, j) => sum + (j.underReview || 0), 0)
  const totalInterviews = publishedJobs.reduce((sum, j) => sum + (j.inInterview || 0), 0)

  const handleReviewJob = (jobId) => {
    setSelectedJobId(jobId)
    navigate(`/recruiter/jobs/${jobId}/candidates`)
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto pb-20">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3.5 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span className="font-medium">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchRecruiterData()}
            className="px-2.5 py-1 bg-red-100 text-red-800 rounded-lg font-semibold hover:bg-red-200 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {loading && jobs.length === 0 ? (
        <div className="py-24 text-center space-y-3">
          <div className="w-9 h-9 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-on-surface">Loading your dashboard...</p>
        </div>
      ) : (
        <>
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-on-surface tracking-tight">
                Talent Pipeline Overview
              </h1>
              <p className="text-xs text-on-surface-variant mt-1">
                Monitor open roles and jump straight into reviewing top candidates.
              </p>
            </div>

            <Link
              to="/recruiter/jobs"
              className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 self-start shadow-xs"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              <span>Manage Jobs</span>
            </Link>
          </div>

          {/* Unified Horizontal KPI Strip */}
          <section
            aria-label="Key metrics"
            className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card overflow-hidden"
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 bg-surface-container-low/30">
              <div className="min-w-0 px-6 py-5 flex items-center gap-3.5 border-b sm:border-r lg:border-b-0 border-outline-variant/60">
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[19px]">work</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary block">
                    Active Jobs
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-bold text-on-surface">{activeJobs.length}</span>
                    <span className="text-[11px] text-secondary truncate">
                      of {publishedJobs.length}
                    </span>
                  </div>
                </div>
              </div>

              <div className="min-w-0 px-6 py-5 flex items-center gap-3.5 border-b lg:border-b-0 lg:border-r border-outline-variant/60">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[19px]">groups</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary block">
                    Total Applicants
                  </span>
                  <span className="text-xl font-bold text-on-surface block">{totalApplicants}</span>
                </div>
              </div>

              <div className="min-w-0 px-6 py-5 flex items-center gap-3.5 border-r border-outline-variant/60">
                <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[19px]">hourglass_top</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary block">
                    In Review
                  </span>
                  <span className="text-xl font-bold text-on-surface block">{totalUnderReview}</span>
                </div>
              </div>

              <div className="min-w-0 px-6 py-5 flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[19px]">record_voice_over</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary block">
                    Interviewing
                  </span>
                  <span className="text-xl font-bold text-on-surface block">{totalInterviews}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Main 2-Column Overview: Open Jobs + Top Candidates */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Open Jobs (8 cols) */}
            <section className="lg:col-span-8 bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card overflow-hidden">
              <div className="px-6 py-4 border-b border-outline-variant/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-on-surface">Open Job Postings</h2>
                  <span className="text-xs text-secondary font-medium">{publishedJobs.length}</span>
                </div>
                <Link
                  to="/recruiter/jobs"
                  className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
                >
                  <span>View all</span>
                  <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </Link>
              </div>

              {publishedJobs.length === 0 ? (
                <div className="px-6 py-12 text-center space-y-2">
                  <p className="text-sm font-semibold text-on-surface">No published jobs yet</p>
                  <p className="text-xs text-secondary">
                    Create a role in Job Management to start receiving applications.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-outline-variant/60">
                  {publishedJobs.map((job) => (
                    <div
                      key={job.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-container-low/40 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-on-surface truncate">
                            {job.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => toggleJobStatus(job.id)}
                            title={
                              job.isActive
                                ? 'Click to pause applications'
                                : 'Click to resume applications'
                            }
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              job.isActive
                                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80'
                                : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/80'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                job.isActive ? 'bg-emerald-500' : 'bg-amber-500'
                              }`}
                            />
                            {job.isActive ? 'Active' : 'Paused'}
                          </button>
                        </div>

                        <p className="text-xs text-secondary truncate">
                          {[job.department, job.location, job.workMode]
                            .filter(Boolean)
                            .join(' · ')}
                          {job.maxExperience
                            ? ` · ${job.minExperience || 0}–${job.maxExperience} yrs`
                            : job.minExperience > 0
                            ? ` · ${job.minExperience}+ yrs`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 shrink-0 justify-between sm:justify-end">
                        <div className="text-left sm:text-right">
                          <span className="text-sm font-bold text-on-surface block leading-none">
                            {job.applicantsTotal || 0}
                          </span>
                          <span className="text-[10px] text-secondary font-medium">
                            applicants
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleReviewJob(job.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity inline-flex items-center gap-1"
                        >
                          <span>Review</span>
                          <span className="material-symbols-outlined text-[15px]">chevron_right</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Draft Jobs (4 cols) */}
            <section className="lg:col-span-4 bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card overflow-hidden">
              <div className="px-5 py-4 border-b border-outline-variant/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-on-surface">Draft Jobs</h2>
                  <span className="text-xs text-secondary font-medium">{draftJobs.length}</span>
                </div>
                <Link
                  to="/recruiter/jobs"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Manage
                </Link>
              </div>

              {draftJobs.length === 0 ? (
                <div className="px-5 py-10 text-center space-y-1.5">
                  <p className="text-xs font-medium text-on-surface-variant">No draft jobs</p>
                  <p className="text-[11px] text-secondary">
                    Unpublished roles saved as drafts will appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-outline-variant/60">
                  {draftJobs.map((job) => (
                    <Link
                      key={job.id}
                      to={`/recruiter/jobs/${job.id}/edit`}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-surface-container-low/40 transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <span className="text-xs font-bold text-on-surface truncate block">
                          {job.title}
                        </span>
                        <p className="text-[11px] text-secondary truncate">
                          {[job.department, job.location, job.workMode]
                            .filter(Boolean)
                            .join(' · ') || 'Details incomplete'}
                        </p>
                      </div>

                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-container text-secondary shrink-0">
                        Draft
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
