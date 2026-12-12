import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useRecruiterStore } from '../../store/recruiterStore'
import Card from '../../components/ui/Card'

export default function RecruiterAnalytics() {
  const { setPageTitle } = useUIStore()
  const { jobs, getRankedCandidates, fetchRecruiterData } = useRecruiterStore()

  useEffect(() => {
    setPageTitle('Recruiter Pipeline Analytics')
    fetchRecruiterData()
  }, [setPageTitle, fetchRecruiterData])

  const publishedJobs = jobs.filter((j) => j.status !== 'DRAFT')
  const publishedJobIds = new Set(publishedJobs.map((j) => j.id))
  const rankedPool = getRankedCandidates('all').filter((c) => publishedJobIds.has(c.jobId) && c.rank != null)

  // Total funnel aggregates (Model A, published jobs only)
  const totalApplicants = publishedJobs.reduce((acc, j) => acc + (j.applicantsTotal || 0), 0)
  const underReviewCount = publishedJobs.reduce((acc, j) => acc + (j.underReview || 0), 0)
  const totalShortlisted = publishedJobs.reduce((acc, j) => acc + (j.shortlisted || 0), 0)
  const totalInterview = publishedJobs.reduce((acc, j) => acc + (j.inInterview || 0), 0)
  const totalRejected = publishedJobs.reduce((acc, j) => acc + (j.rejected || 0), 0)

  // Composite score tier counts
  const tierCounts = {
    exceptional: rankedPool.filter((c) => c.overallScore >= 85).length,
    strong: rankedPool.filter((c) => c.overallScore >= 70 && c.overallScore < 85).length,
    moderate: rankedPool.filter((c) => c.overallScore >= 55 && c.overallScore < 70).length,
    marginal: rankedPool.filter((c) => c.overallScore < 55).length,
  }

  // Pillar averages
  const poolSize = rankedPool.length || 1
  const avgSkills = rankedPool.length > 0 ? Math.round(rankedPool.reduce((sum, c) => sum + (c.pillarScores?.skills || 0), 0) / poolSize) : 0
  const avgExp = rankedPool.length > 0 ? Math.round(rankedPool.reduce((sum, c) => sum + (c.pillarScores?.experience || 0), 0) / poolSize) : 0
  const avgProj = rankedPool.length > 0 ? Math.round(rankedPool.reduce((sum, c) => sum + (c.pillarScores?.projects || 0), 0) / poolSize) : 0
  const avgPow = rankedPool.length > 0 ? Math.round(rankedPool.reduce((sum, c) => sum + (c.pillarScores?.proof_of_work || 0), 0) / poolSize) : 0

  // Real DB-derived KPI metrics
  const pendingReviewCount = rankedPool.filter(
    (c) => c.status === 'Applied' || c.status === 'Evaluating'
  ).length

  const reachedShortlist = totalShortlisted + totalInterview
  const shortlistToInterviewRate =
    reachedShortlist > 0 ? Math.round((totalInterview / reachedShortlist) * 100) : 0

  const avgMatchScore = rankedPool.length > 0
    ? Math.round(rankedPool.reduce((sum, c) => sum + (c.overallScore || 0), 0) / rankedPool.length)
    : 0

  const totalVerified = rankedPool.filter((c) =>
    Boolean(c.github_telemetry?.verified || c.githubProfile?.verified)
  ).length
  const verificationRate = rankedPool.length > 0 ? Math.round((totalVerified / rankedPool.length) * 100) : 0

  const baseTotal = totalApplicants || 1
  const funnelStages = [
    { stage: '1. Applications Received', count: totalApplicants, percent: 100, color: 'bg-primary' },
    { stage: '2. Under Review', count: underReviewCount, percent: Math.round((underReviewCount / baseTotal) * 100), color: 'bg-amber-600' },
    { stage: '3. Shortlisted', count: totalShortlisted, percent: Math.round((totalShortlisted / baseTotal) * 100), color: 'bg-blue-600' },
    { stage: '4. Interviewing', count: totalInterview, percent: Math.round((totalInterview / baseTotal) * 100), color: 'bg-purple-600' },
    { stage: '5. Rejected', count: totalRejected, percent: Math.round((totalRejected / baseTotal) * 100), color: 'bg-red-500' },
  ]

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-on-surface tracking-tight">Hiring Analytics</h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Overview of applicant progress, match quality, and verified GitHub profiles across published jobs
          </p>
        </div>
      </div>

      {/* Top 4 KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border border-outline-variant/60">
          <span className="text-xs font-semibold text-secondary uppercase">Pending Initial Review</span>
          <div className="text-2xl font-bold text-on-surface mt-2">{pendingReviewCount}</div>
          <p className="text-[11px] text-secondary font-medium mt-1">Applied candidates awaiting triage</p>
        </Card>

        <Card className="border border-outline-variant/60">
          <span className="text-xs font-semibold text-secondary uppercase">Shortlist-to-Interview</span>
          <div className="text-2xl font-bold text-primary mt-2">{shortlistToInterviewRate}%</div>
          <p className="text-[11px] text-on-surface-variant mt-1">{totalInterview} of {reachedShortlist} reached interview</p>
        </Card>

        <Card className="border border-outline-variant/60">
          <span className="text-xs font-semibold text-secondary uppercase">Average Match</span>
          <div className="text-2xl font-bold text-primary mt-2">{avgMatchScore}%</div>
          <p className="text-[11px] text-on-surface-variant mt-1">Across {rankedPool.length} evaluated applicants</p>
        </Card>

        <Card className="border border-outline-variant/60">
          <span className="text-xs font-semibold text-secondary uppercase">GitHub Verified</span>
          <div className="text-2xl font-bold text-emerald-700 mt-2">{verificationRate}%</div>
          <p className="text-[11px] text-emerald-700 font-medium mt-1">{totalVerified} verified GitHub accounts</p>
        </Card>
      </div>

      {/* Funnel & Conversion Chart Card */}
      <Card className="space-y-4 border border-outline-variant/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">insights</span>
            <h2 className="text-sm font-bold text-on-surface">Hiring Funnel Conversion</h2>
          </div>
          <span className="text-xs text-on-surface-variant">Across published jobs</span>
        </div>

        <div className="space-y-3 pt-2">
          {funnelStages.map((item) => (
            <div key={item.stage} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-on-surface">{item.stage}</span>
                <span className="font-bold text-on-surface">
                  {item.count} candidates ({item.percent}%)
                </span>
              </div>
              <div className="w-full bg-surface-container rounded-full h-2.5 overflow-hidden">
                <div
                  className={`${item.color} h-full rounded-full transition-all duration-500`}
                  style={{ width: `${item.percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Candidate Quality Tier Distribution */}
      <Card className="space-y-3 border border-outline-variant/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">donut_large</span>
            <h2 className="text-sm font-bold text-on-surface">Candidate Match Tier Distribution</h2>
          </div>
          <span className="text-xs text-on-surface-variant">Active pool breakdown</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-center">
            <span className="text-xl font-bold text-emerald-800 block leading-tight">{tierCounts.exceptional}</span>
            <span className="text-[11px] font-semibold text-emerald-700">Exceptional (85%+)</span>
          </div>
          <div className="bg-blue-50 border border-blue-200 p-3 rounded-xl text-center">
            <span className="text-xl font-bold text-blue-800 block leading-tight">{tierCounts.strong}</span>
            <span className="text-[11px] font-semibold text-blue-700">Strong (70–84%)</span>
          </div>
          <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-center">
            <span className="text-xl font-bold text-amber-800 block leading-tight">{tierCounts.moderate}</span>
            <span className="text-[11px] font-semibold text-amber-700">Moderate (55–69%)</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl text-center">
            <span className="text-xl font-bold text-slate-700 block leading-tight">{tierCounts.marginal}</span>
            <span className="text-[11px] font-semibold text-slate-600">Marginal (&lt;55%)</span>
          </div>
        </div>
      </Card>

      {/* Two Column Grid: Match Breakdown Averages + Job Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Match Breakdown Averages */}
        <Card className="space-y-4 border border-outline-variant/60">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-on-surface flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-[18px]">equalizer</span>
              Average Candidate Scores
            </h2>
            <span className="text-xs text-on-surface-variant font-medium">Across all roles</span>
          </div>

          <div className="space-y-4 pt-2">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-on-surface">Skills Match</span>
                <span className="font-bold text-primary">{avgSkills}%</span>
              </div>
              <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden">
                <div className="bg-primary h-full rounded-full" style={{ width: `${avgSkills}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-on-surface">Experience</span>
                <span className="font-bold text-blue-700">{avgExp}%</span>
              </div>
              <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden">
                <div className="bg-blue-600 h-full rounded-full" style={{ width: `${avgExp}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-on-surface">Projects</span>
                <span className="font-bold text-purple-700">{avgProj}%</span>
              </div>
              <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden">
                <div className="bg-purple-600 h-full rounded-full" style={{ width: `${avgProj}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-on-surface">Code &amp; Public Work</span>
                <span className="font-bold text-emerald-700">{avgPow}%</span>
              </div>
              <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden">
                <div className="bg-emerald-600 h-full rounded-full" style={{ width: `${avgPow}%` }} />
              </div>
            </div>
          </div>
        </Card>

        {/* Job Breakdown Table */}
        <Card className="space-y-4 border border-outline-variant/60">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-on-surface flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-[18px]">table_chart</span>
              Applicants by Job
            </h2>
            <Link to="/recruiter/jobs" className="text-xs font-semibold text-primary hover:underline">
              View Jobs
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-container-low text-secondary border-b border-outline-variant">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Job Title</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Applied</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Shortlist</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Interview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40">
                {publishedJobs.map((j) => (
                  <tr key={j.id} className="hover:bg-surface-container-low/40">
                    <td className="py-2.5 px-3 font-semibold text-on-surface truncate max-w-[180px]">
                      {j.title}
                    </td>
                    <td className="py-2.5 px-3 text-center">{j.applicantsTotal}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-primary">{j.shortlisted}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-purple-700">{j.inInterview}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  )
}
