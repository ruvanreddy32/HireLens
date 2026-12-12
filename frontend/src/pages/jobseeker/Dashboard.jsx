import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { useUIStore } from '../../store/uiStore'
import { useJobSeekerStore } from '../../store/jobSeekerStore'
import { calculateMarketSkillCoverage } from '../../utils/skillsCoverage'
import { formatSalaryRange, formatWorkMode, formatEmploymentType, getInitials } from '../../utils/format'

import Card from '../../components/ui/Card'
import SectionHeader from '../../components/ui/SectionHeader'
import RelevanceBadge from '../../components/ui/RelevanceBadge'
import StatusBadge from '../../components/ui/StatusBadge'

// ─── Sub-components ───────────────────────────────────────────────

function WelcomeHero({ user, activeAppCount }) {
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const firstName = user?.name ? user.name.split(' ')[0] : 'Job Seeker'

  return (
    <Card className="bg-gradient-to-r from-surface-container-lowest via-surface-container-lowest to-surface-container-low border border-outline-variant/80 shadow-card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-primary text-on-primary font-bold text-base flex items-center justify-center shadow-subtle shrink-0">
            {getInitials(user?.name, 'JS')}
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold text-on-surface tracking-tight">
                {greeting}, {firstName}
              </h1>
              {activeAppCount > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-primary border border-blue-200/80">
                  {activeAppCount} Active {activeAppCount === 1 ? 'Application' : 'Applications'}
                </span>
              )}
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Here are your top matching jobs and application updates.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <Link
            to="/resume"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container text-on-surface text-xs font-semibold border border-outline-variant transition-colors"
          >
            <span className="material-symbols-outlined text-[16px] text-primary">description</span>
            Manage Resumes
          </Link>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:opacity-90 text-on-primary text-xs font-semibold shadow-xs transition-opacity"
          >
            <span className="material-symbols-outlined text-[16px]">search</span>
            Explore Roles
          </Link>
        </div>
      </div>
    </Card>
  )
}

function KpiStatsStrip({ stats }) {
  const items = [
    {
      label: 'Active Applications',
      value: stats.activeApplications,
      subtext: stats.activeApplications > 0 ? 'In active hiring pipeline' : 'No active applications',
      icon: 'send',
      iconBg: 'bg-blue-50 text-primary',
    },
    {
      label: 'Open Jobs',
      value: stats.jobMatches,
      subtext: `${stats.jobMatches} open ${stats.jobMatches === 1 ? 'role' : 'roles'} available`,
      icon: 'auto_awesome',
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'In Review & Interview',
      value: stats.inReviewCount,
      subtext:
        stats.inReviewCount > 0
          ? 'Being reviewed or interviewed'
          : stats.activeApplications > 0
          ? 'Submitted, awaiting review'
          : 'No active applications',
      icon: 'hourglass_top',
      iconBg: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Relevant Jobs',
      value: stats.relevantJobsCount,
      subtext: stats.relevantSubtext,
      icon: 'verified',
      iconBg: 'bg-indigo-50 text-indigo-700',
    },
  ]

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {items.map((item) => (
        <Card
          key={item.label}
          className="p-4 sm:p-5 flex flex-col justify-between border border-outline-variant/70 shadow-card hover:border-primary/30 transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-on-surface-variant">{item.label}</span>
            <div className={`w-8 h-8 rounded-lg ${item.iconBg} flex items-center justify-center shrink-0`}>
              <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-on-surface tracking-tight">{item.value}</div>
            <p className="text-[11px] font-medium text-secondary mt-0.5 truncate">{item.subtext}</p>
          </div>
        </Card>
      ))}
    </div>
  )
}

function MatchedRolesSection({ jobs, totalMatches, hasPrimaryCompletedResume, primaryResumeTitle }) {
  return (
    <div className="space-y-3.5">
      <SectionHeader
        title="Top Relevant Opportunities"
        subtitle={
          hasPrimaryCompletedResume
            ? `Top ${Math.min(5, jobs.length || 5)} roles relevant to your primary resume${primaryResumeTitle ? ` (${primaryResumeTitle})` : ''}`
            : 'Upload and parse a primary resume to see relevant roles here'
        }
        right={
          <Link
            to="/jobs"
            className="text-primary text-xs font-semibold hover:underline inline-flex items-center gap-1"
          >
            <span>View All ({totalMatches})</span>
            <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
          </Link>
        }
      />

      {jobs.length === 0 ? (
        <Card className="text-center py-10 text-on-surface-variant border border-outline-variant/60 space-y-2">
          <div className="w-12 h-12 rounded-xl bg-surface-container flex items-center justify-center mx-auto text-outline mb-1">
            <span className="material-symbols-outlined text-[24px]">
              {hasPrimaryCompletedResume ? 'work_outline' : 'description'}
            </span>
          </div>
          <p className="text-sm font-semibold text-on-surface">
            {hasPrimaryCompletedResume
              ? 'No relevant openings found for your primary resume yet'
              : 'No parsed primary resume yet'}
          </p>
          <p className="text-xs text-secondary max-w-md mx-auto">
            {hasPrimaryCompletedResume
              ? 'You can still browse all open positions on the job board or switch your primary resume.'
              : 'Upload a resume (or wait for parsing to complete) to see roles tailored to your primary profile.'}
          </p>
          <div className="pt-2 flex items-center justify-center gap-2.5 flex-wrap">
            {!hasPrimaryCompletedResume && (
              <Link
                to="/resume"
                className="px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                Manage Resumes
              </Link>
            )}
            <Link
              to="/jobs"
              className="px-3.5 py-2 rounded-xl border border-outline-variant text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
            >
              Browse All Open Jobs
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <Card
              key={job.id}
              className="p-4 sm:p-5 border border-outline-variant/70 shadow-card hover:border-primary/40 hover:shadow-card-hover transition-all duration-200"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-base shrink-0 shadow-subtle ${job.companyColor}`}
                  >
                    {job.companyInitial}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-on-surface hover:text-primary transition-colors">
                        {job.title}
                      </h3>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-surface-container text-secondary">
                        {job.workType}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant font-medium">
                      {job.company} • {job.location}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                  {job.relevance?.label ? (
                    <RelevanceBadge relevance={job.relevance} />
                  ) : !job.hasCompletedResume ? (
                    <span className="text-[10px] font-semibold text-secondary bg-surface-container px-2.5 py-1 rounded-full border border-outline-variant/60">
                      Upload Resume
                    </span>
                  ) : null}
                </div>
              </div>

              {job.hasCompletedResume && job.relevance?.totalRequired > 0 && job.relevance?.matchedCount > 0 && (
                <p className="text-[11px] font-medium text-secondary mt-2">
                  Matches <strong className="text-on-surface">{job.relevance.matchedCount}</strong> of {job.relevance.totalRequired} required skills
                </p>
              )}

              {/* Skill chips */}
              {job.skills && job.skills.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-2">
                  <span className="text-[11px] font-medium text-secondary mr-1">Skills:</span>
                  {job.skills.slice(0, 4).map((skill) => (
                    <span
                      key={skill}
                      className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-surface-container-low text-on-surface-variant border border-outline-variant/60"
                    >
                      {skill}
                    </span>
                  ))}
                  {job.skills.length > 4 && (
                    <span className="text-[10px] text-secondary">+{job.skills.length - 4} more</span>
                  )}
                </div>
              )}

              {/* Bottom Row: Salary + CTA */}
              <div className="flex items-center justify-between pt-3 mt-1 border-t border-outline-variant/50 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-emerald-600">
                    payments
                  </span>
                  <span className="font-semibold text-on-surface">{job.salary}</span>
                </div>
                <Link
                  to={`/jobs/${job.id}`}
                  className="px-3.5 py-1.5 rounded-lg bg-primary hover:opacity-90 text-on-primary font-semibold text-xs transition-opacity flex items-center gap-1 shadow-subtle"
                >
                  <span>View Details &amp; Apply</span>
                  <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

import { toBackendStatus, toUIStatus } from '../../utils/applicationStatus'

function ApplicationStageStepper({ status }) {
  const uiStatus = toUIStatus(toBackendStatus(status))
  const isRejected = uiStatus === 'Rejected'
  const isWithdrawn = uiStatus === 'Withdrawn'
  const isInterviewing = uiStatus === 'Interviewing'
  const isShortlisted = uiStatus === 'Shortlisted' || isInterviewing
  const isReviewing = uiStatus === 'Under Review' || isShortlisted

  if (isWithdrawn) {
    return (
      <div className="inline-flex items-center gap-1.5 text-xs text-secondary bg-surface-container px-2.5 py-1 rounded-lg border border-outline-variant/70">
        <span className="material-symbols-outlined text-[14px]">unpublished</span>
        <span className="font-semibold text-[11px]">Withdrawn</span>
      </div>
    )
  }

  if (isRejected) {
    return (
      <div className="inline-flex items-center gap-1.5 text-xs text-red-600 bg-red-50/80 px-2.5 py-1 rounded-lg border border-red-200/80">
        <span className="material-symbols-outlined text-[14px]">cancel</span>
        <span className="font-semibold text-[11px]">Role Closed / Not Selected</span>
      </div>
    )
  }

  const steps = [
    { label: 'Submitted', done: uiStatus !== 'Evaluating' },
    { label: 'Under Review', done: isReviewing },
    { label: 'Shortlisted', done: isShortlisted },
    { label: 'Interviewing', done: isInterviewing },
  ]

  return (
    <div className="flex items-center gap-2 text-[11px] flex-wrap">
      {steps.map((step, idx) => (
        <div key={step.label} className="flex items-center gap-1.5">
          <div
            className={`flex items-center gap-1 px-2.5 py-0.5 rounded-md font-semibold ${
              step.done
                ? 'bg-blue-50 text-primary border border-blue-200/80'
                : 'bg-surface-container text-secondary/60 border border-outline-variant/50'
            }`}
          >
            <span className="material-symbols-outlined text-[13px]">
              {step.done ? 'check_circle' : 'radio_button_unchecked'}
            </span>
            <span>{step.label}</span>
          </div>
          {idx < steps.length - 1 && (
            <span className="text-secondary/40 font-bold">›</span>
          )}
        </div>
      ))}
    </div>
  )
}

function ApplicationPipelineSection({ applications }) {
  return (
    <div className="space-y-3.5">
      <SectionHeader
        title="My Applications"
        subtitle="Live status updates across your submitted applications"
        right={
          <Link
            to="/applications"
            className="text-primary text-xs font-semibold hover:underline inline-flex items-center gap-1"
          >
            <span>View All ({applications.length})</span>
            <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
          </Link>
        }
      />

      {applications.length === 0 ? (
        <Card className="text-center py-10 text-on-surface-variant border border-outline-variant/60 space-y-2">
          <div className="w-12 h-12 rounded-xl bg-surface-container flex items-center justify-center mx-auto text-outline mb-1">
            <span className="material-symbols-outlined text-[24px]">send</span>
          </div>
          <p className="text-sm font-semibold text-on-surface">No submitted applications yet</p>
          <p className="text-xs text-secondary max-w-sm mx-auto">
            Apply to top-matched roles with your tailored resume variants to track real-time hiring stages here.
          </p>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity mt-2"
          >
            Browse Open Roles
          </Link>
        </Card>
      ) : (
        <Card padding={false} className="border border-outline-variant/70 shadow-card overflow-hidden">
          <div className="divide-y divide-outline-variant/50">
            {applications.slice(0, 4).map((app) => (
              <div
                key={app.id}
                className="p-4 sm:p-5 space-y-2.5 hover:bg-surface-container-low/40 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-on-surface">{app.company}</span>
                      <span className="text-xs text-on-surface-variant font-medium">• {app.role}</span>
                    </div>
                    <p className="text-[11px] text-secondary mt-0.5">
                      Applied on <span className="font-medium text-on-surface">{app.appliedDate}</span>
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={app.status} />
                  </div>
                </div>

                <div className="pt-1">
                  <ApplicationStageStepper status={app.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}

function MarketSkillAlignmentCard({ marketAlignment, hasResumes }) {
  if (!hasResumes) {
    return (
      <Card className="p-5 space-y-4 border border-outline-variant/70 shadow-card">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-on-surface">Market Skill Fit</h2>
            <p className="text-xs text-on-surface-variant font-medium">Open Jobs vs Your Profile</p>
          </div>
          <span className="inline-flex items-center text-[10px] font-bold text-secondary bg-surface-container px-2.5 py-0.5 rounded-full border border-outline-variant/60">
            No Resume
          </span>
        </div>

        <p className="text-xs text-secondary leading-relaxed">
          Upload a resume in Resume Management to see how your skills match active job openings.
        </p>

        <Link
          to="/resume"
          className="w-full py-2.5 px-3 rounded-xl bg-primary text-on-primary text-xs font-semibold transition-opacity hover:opacity-90 flex items-center justify-center gap-1.5 shadow-xs"
        >
          <span className="material-symbols-outlined text-[15px]">upload_file</span>
          <span>Upload Resume</span>
        </Link>
      </Card>
    )
  }

  return (
    <Card className="p-5 space-y-4 border border-outline-variant/70 shadow-card">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-on-surface">Market Skill Fit</h2>
          <p className="text-xs text-on-surface-variant font-medium">Open Jobs vs Your Profile</p>
        </div>
        <span className="inline-flex items-center text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
          <span className="material-symbols-outlined text-[13px] mr-0.5">trending_up</span>
          {marketAlignment.coveragePercent}% Alignment
        </span>
      </div>

      {/* Coverage Progress Bar */}
      <div>
        <div className="flex justify-between items-center text-xs font-semibold mb-1.5">
          <span className="text-secondary">Coverage Across Active Roles</span>
          <span className="text-on-surface">{marketAlignment.coveragePercent}%</span>
        </div>
        <div className="w-full bg-surface-container rounded-full h-2">
          <div
            className="bg-primary h-2 rounded-full transition-all duration-700"
            style={{ width: `${marketAlignment.coveragePercent}%` }}
          />
        </div>
      </div>

      {/* In-Demand Skills You Have */}
      {marketAlignment.inDemandPossessed.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-secondary flex items-center gap-1">
            <span className="material-symbols-outlined text-[13px] text-emerald-600">check_circle</span>
            High-Demand Skills You Possess:
          </span>
          <div className="flex flex-wrap gap-1">
            {marketAlignment.inDemandPossessed.map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200/60"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Recommended Skills to Unlock More Roles */}
      {marketAlignment.inDemandMissing && marketAlignment.inDemandMissing.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-outline-variant/50">
          <span className="text-[11px] font-semibold text-secondary flex items-center gap-1">
            <span className="material-symbols-outlined text-[13px] text-primary">add_circle</span>
            Recommended Skills to Add:
          </span>
          <div className="flex flex-wrap gap-1">
            {marketAlignment.inDemandMissing.map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-surface-container-low text-primary border border-outline-variant/60"
              >
                +{skill}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-secondary leading-relaxed pt-0.5">
            Open roles frequently ask for {marketAlignment.inDemandMissing.slice(0, 3).join(', ')}. Include any you use on your resume.
          </p>
        </div>
      )}

      <Link
        to="/resume"
        className="w-full py-2.5 px-3 rounded-xl bg-surface-container-high hover:bg-surface-container text-primary text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 border border-outline-variant/80"
      >
        <span>Resume Management</span>
        <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
      </Link>
    </Card>
  )
}

// ─── Main Page ────────────────────────────────────────────────────

export default function Dashboard() {
  const { setPageTitle } = useUIStore()
  const { user } = useAuthStore()
  const { activeJobs, applications, resumes, fetchData } = useJobSeekerStore()

  useEffect(() => {
    setPageTitle('Dashboard')
    fetchData()
  }, [setPageTitle, fetchData])

  const hasProcessingItems =
    applications.some((a) => (a.status || '').toUpperCase() === 'PROCESSING') ||
    resumes.some((r) => (r.parseStatus || '').toUpperCase() === 'PROCESSING')

  useEffect(() => {
    if (!hasProcessingItems) return
    const timer = setInterval(() => {
      fetchData(true)
    }, 4000)
    return () => clearInterval(timer)
  }, [hasProcessingItems, fetchData])

  const primaryResume = useMemo(
    () => resumes.find((r) => r.isPrimary) || null,
    [resumes]
  )

  const hasPrimaryCompletedResume = useMemo(
    () =>
      Boolean(
        primaryResume &&
          String(primaryResume.parseStatus || '').toUpperCase() === 'COMPLETED' &&
          primaryResume.parsedData
      ),
    [primaryResume]
  )

  const relevantActiveJobs = useMemo(
    () =>
      hasPrimaryCompletedResume
        ? activeJobs.filter(
            (j) =>
              j.relevance?.tier === 'HIGHLY_RELEVANT' || j.relevance?.tier === 'RELEVANT'
          )
        : [],
    [activeJobs, hasPrimaryCompletedResume]
  )

  const highlyRelevantCount = useMemo(
    () =>
      hasPrimaryCompletedResume
        ? activeJobs.filter((j) => j.relevance?.tier === 'HIGHLY_RELEVANT').length
        : 0,
    [activeJobs, hasPrimaryCompletedResume]
  )

  const mappedJobs = useMemo(() => {
    return relevantActiveJobs.slice(0, 5).map((j) => ({
      id: j.id,
      title: j.title,
      company: j.company || 'HireLens Partner',
      companyInitial: (j.company?.[0] || j.title?.[0] || 'J').toUpperCase(),
      companyColor: 'bg-primary text-on-primary',
      location: j.location || 'Remote',
      workType: `${formatWorkMode(j.workMode)}${j.employmentType ? ` · ${formatEmploymentType(j.employmentType)}` : ''}`,
      salary: formatSalaryRange(j.minSalary, j.maxSalary, 'Competitive'),
      skills: Array.isArray(j.requiredSkills) ? j.requiredSkills : [],
      relevance: j.relevance || null,
      hasCompletedResume: hasPrimaryCompletedResume,
    }))
  }, [relevantActiveJobs, hasPrimaryCompletedResume])

  const stats = useMemo(() => {
    const activeApps = applications.filter(
      (a) => a.status !== 'WITHDRAWN' && a.status !== 'REJECTED'
    )
    const inReview = applications.filter(
      (a) => a.status === 'REVIEWING' || a.status === 'SHORTLISTED' || a.status === 'INTERVIEWING'
    ).length

    const relevantSubtext = !hasPrimaryCompletedResume
      ? 'Upload & parse a primary resume'
      : highlyRelevantCount > 0
      ? `${highlyRelevantCount} highly relevant to primary`
      : relevantActiveJobs.length > 0
      ? `${relevantActiveJobs.length} relevant to primary`
      : 'No relevant roles for primary resume'

    return {
      activeApplications: activeApps.length,
      jobMatches: activeJobs.length,
      inReviewCount: inReview,
      relevantJobsCount: hasPrimaryCompletedResume ? relevantActiveJobs.length : '--',
      relevantSubtext,
    }
  }, [
    applications,
    activeJobs.length,
    hasPrimaryCompletedResume,
    relevantActiveJobs.length,
    highlyRelevantCount,
  ])

  const marketAlignment = useMemo(
    () => calculateMarketSkillCoverage(activeJobs, hasPrimaryCompletedResume),
    [activeJobs, hasPrimaryCompletedResume]
  )

  const mappedApplications = useMemo(
    () =>
      applications.map((app) => ({
        id: app.id,
        company: app.job?.company || 'HireLens Client',
        role: app.job?.title || 'Applied Position',
        appliedDate: app.createdAt
          ? new Date(app.createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })
          : 'Recent',
        status: toUIStatus(app.status),
      })),
    [applications]
  )

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto pb-24">
      {/* 1. Header / Welcome Hero */}
      <WelcomeHero user={user} activeAppCount={stats.activeApplications} />

      {/* 2. Full-width 4-KPI Metric Strip */}
      <KpiStatsStrip stats={stats} />

      {/* 3. 2-Column Responsive Layout (Left 8 cols ~68% / Right 4 cols ~32%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column — Primary Job-Seeking Workspace (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          <MatchedRolesSection
            jobs={mappedJobs}
            totalMatches={activeJobs.length}
            hasPrimaryCompletedResume={hasPrimaryCompletedResume}
            primaryResumeTitle={primaryResume?.title}
          />
          <ApplicationPipelineSection applications={mappedApplications} />
        </div>

        {/* Right Column — Market Skill Fit (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          <MarketSkillAlignmentCard marketAlignment={marketAlignment} hasResumes={hasPrimaryCompletedResume} />
        </div>
      </div>
    </div>
  )
}
