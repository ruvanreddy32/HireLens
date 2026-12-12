import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useRecruiterStore } from '../../store/recruiterStore'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import RadialGauge from '../../components/ui/RadialGauge'
import { evaluationLabel } from '../../utils/scoring'
import ResumePdfButton from '../../components/ui/ResumePdfButton'
import CandidateContactLinks from '../../components/recruiter/candidate-review/CandidateContactLinks'
import CandidateSkillsAlignmentCard from '../../components/recruiter/candidate-review/CandidateSkillsAlignmentCard'
import CandidateVerificationCard from '../../components/recruiter/candidate-review/CandidateVerificationCard'
import {
  PIPELINE_STAGE_OPTIONS,
  canTransitionUIStatus,
  isTerminalOrLockedStatus,
} from '../../utils/applicationStatus'

export default function CandidateAnalysis() {
  const { setPageTitle } = useUIStore()
  const { id } = useParams()

  const {
    candidates,
    jobs,
    getCandidateRanking,
    updateCandidateStatus,
    addCandidateNote,
    getEffectiveWeights,
    fetchRecruiterData,
    loading,
  } = useRecruiterStore()

  const [noteText, setNoteText] = useState('')

  useEffect(() => {
    if (candidates.length === 0) {
      fetchRecruiterData()
    }
  }, [candidates.length, fetchRecruiterData])

  const candidate = getCandidateRanking(candidates.find((c) => c.id === id))
  const job = jobs.find((j) => j.id === candidate?.jobId)
  const effectiveWeights = getEffectiveWeights(candidate?.jobId)

  useEffect(() => {
    setPageTitle(`Candidate Analysis — ${candidate?.name || 'Evaluation'}`)
  }, [candidate?.name, setPageTitle])

  if (!candidate) {
    if (loading) return <p className="p-8 text-center text-sm" role="status">Loading applicant…</p>

    return (
      <div className="p-8 text-center text-on-surface-variant">
        <h2 className="text-lg font-bold">Candidate not found</h2>
        <Link to="/recruiter/candidates" className="text-primary hover:underline mt-2 inline-block">
          Return to Candidate Ranking
        </Link>
      </div>
    )
  }

  const overallScore = candidate.overallScore
  const tierInfo = candidate.tierInfo
  const totalWeight =
    (effectiveWeights.skills || 0) +
      (effectiveWeights.experience || 0) +
      (effectiveWeights.projects || 0) +
      (effectiveWeights.proof_of_work || 0) || 1
  const normWeights = {
    skills: Math.round(((effectiveWeights.skills || 0) / totalWeight) * 100),
    experience: Math.round(((effectiveWeights.experience || 0) / totalWeight) * 100),
    projects: Math.round(((effectiveWeights.projects || 0) / totalWeight) * 100),
    proof_of_work: Math.round(((effectiveWeights.proof_of_work || 0) / totalWeight) * 100),
  }

  const ghTelemetry =
    candidate.github_telemetry ||
    candidate.githubProfile ||
    candidate.parsedInfo?.github_telemetry ||
    candidate.proofOfWorkDetails?.githubTelemetry
  const isGhVerified = Boolean(ghTelemetry?.verified)

  const handleAddNote = (e) => {
    e.preventDefault()
    if (!noteText.trim()) return
    addCandidateNote(candidate.id, noteText.trim())
    setNoteText('')
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto pb-24">
      {/* Top Navigation & Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
          <Link
            to={job ? `/recruiter/jobs/${job.id}/candidates` : '/recruiter/candidates'}
            className="hover:text-primary flex items-center gap-1 font-medium transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            Back to Candidates
          </Link>
          <span>/</span>
          <span className="text-on-surface font-semibold truncate max-w-[200px]">{candidate.name}</span>
          <span>/</span>
          <span className="bg-surface-container px-2 py-0.5 rounded text-[11px] font-semibold text-secondary">
            {job?.title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <ResumePdfButton key={candidate.id} jobId={candidate.jobId} applicationId={candidate.id} />
          <button
            onClick={() => window.print()}
            className="px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs font-semibold text-secondary hover:bg-surface-container-low transition-colors flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">print</span>
            Print Summary
          </button>
        </div>
      </div>

      {/* Hero Profile Banner */}
      <Card className="border border-outline-variant/70 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center font-bold text-xl shadow-md shrink-0 ${candidate.avatarColor}`}
            >
              {candidate.initials}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold text-on-surface">{candidate.name}</h1>
                <StatusBadge status={candidate.status} />
                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${tierInfo.bgColor} ${tierInfo.color}`}>
                  {tierInfo.tier}
                </span>
                {isGhVerified && (
                  <a
                    href={ghTelemetry.profile_url || `https://github.com/${ghTelemetry.github_username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                    title="Verified via GitHub"
                  >
                    <span className="material-symbols-outlined text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                      verified
                    </span>
                    <span>Verified GitHub (@{ghTelemetry.github_username})</span>
                    <span className="material-symbols-outlined text-[12px] text-emerald-600">open_in_new</span>
                  </a>
                )}
              </div>
              <p className="text-xs text-secondary font-medium">
                {candidate.role} • {candidate.company}
              </p>
              <div className="flex items-center gap-3 text-xs text-on-surface-variant flex-wrap pt-0.5">
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-[15px]">work_history</span>
                  {candidate.yearsExp} yrs total exp
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-[15px]">location_on</span>
                  {candidate.location}
                </span>
              </div>
            </div>
          </div>

          {/* Action and Status Changer */}
          <div className="flex items-center gap-2 self-start md:self-center">
            <div className="flex items-center gap-2 bg-surface-container-low px-3 py-1.5 rounded-lg border border-outline-variant">
              <span className="text-xs font-semibold text-secondary">Status:</span>
              <select
                value={candidate.status}
                disabled={isTerminalOrLockedStatus(candidate.status)}
                onChange={(e) => updateCandidateStatus(candidate.id, e.target.value)}
                title={
                  isTerminalOrLockedStatus(candidate.status)
                    ? 'Final status cannot be changed'
                    : 'Advance candidate stage (forward only)'
                }
                className="bg-transparent text-xs font-bold text-primary focus:outline-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {!PIPELINE_STAGE_OPTIONS.includes(candidate.status) && (
                  <option value={candidate.status}>{candidate.status}</option>
                )}
                {PIPELINE_STAGE_OPTIONS.map((stage) => {
                  const isCurrent = stage === candidate.status
                  const canMove = canTransitionUIStatus(candidate.status, stage)
                  return (
                    <option key={stage} value={stage} disabled={!isCurrent && !canMove}>
                      {stage}
                    </option>
                  )
                })}
              </select>
            </div>
          </div>
        </div>

        {/* Contact & Links bar */}
        <div className="pt-3 border-t border-outline-variant/50">
          <CandidateContactLinks candidate={candidate} />
        </div>
      </Card>

      {/* 4-Pillar Score Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Overall Composite Score */}
        <Card className="flex flex-col items-center justify-center text-center p-4 border-2 border-primary/20 bg-surface-container-lowest">
          {overallScore === null ? <span>{evaluationLabel(candidate.evaluationStatus)}</span> :
            <RadialGauge score={overallScore} size="lg" color="text-primary" />}
          {candidate.failedSections.length > 0 && <span className="text-xs">Incomplete: {candidate.failedSections.join(', ')}</span>}
          <span className="text-xs font-bold text-on-surface mt-2">Overall Match Score</span>
          <span className={`text-[11px] font-semibold mt-0.5 ${tierInfo.color}`}>
            {tierInfo.tier}
          </span>
          <span className="text-[10px] text-on-surface-variant mt-1 max-w-[160px]">
            {tierInfo.action}
          </span>
        </Card>

        {/* Pillar 1: Skills */}
        <Card className="flex flex-col justify-between p-4 border border-outline-variant/60">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-secondary uppercase">1. Skills Alignment</span>
              <span className="material-symbols-outlined text-primary text-[18px]">psychology</span>
            </div>
            <div className="text-2xl font-bold text-on-surface mt-2">
              {candidate.pillarScores?.skills ?? 0}%
            </div>
            <div className="w-full bg-surface-container rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-primary h-full rounded-full"
                style={{ width: `${candidate.pillarScores?.skills ?? 0}%` }}
              />
            </div>
          </div>
          <div className="text-[10px] text-on-surface-variant pt-3 border-t border-outline-variant/40 mt-3">
            Weight: {normWeights.skills}% • Skill overlap & related competencies
          </div>
        </Card>

        {/* Pillar 2: Experience Depth */}
        <Card className="flex flex-col justify-between p-4 border border-outline-variant/60">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-secondary uppercase">2. Experience Depth</span>
              <span className="material-symbols-outlined text-blue-600 text-[18px]">work_history</span>
            </div>
            <div className="text-2xl font-bold text-blue-700 mt-2">
              {candidate.pillarScores?.experience ?? 0}%
            </div>
            <div className="w-full bg-surface-container rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-blue-600 h-full rounded-full"
                style={{ width: `${candidate.pillarScores?.experience ?? 0}%` }}
              />
            </div>
          </div>
          <div className="text-[10px] text-on-surface-variant pt-3 border-t border-outline-variant/40 mt-3">
            Weight: {normWeights.experience}% • Tenure fit, seniority level & company stability
          </div>
        </Card>

        {/* Pillar 3: Projects Rigor */}
        <Card className="flex flex-col justify-between p-4 border border-outline-variant/60">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-secondary uppercase">3. Projects</span>
              <span className="material-symbols-outlined text-purple-600 text-[18px]">rocket_launch</span>
            </div>
            <div className="text-2xl font-bold text-purple-700 mt-2">
              {candidate.pillarScores?.projects ?? 0}%
            </div>
            <div className="w-full bg-surface-container rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-purple-600 h-full rounded-full"
                style={{ width: `${candidate.pillarScores?.projects ?? 0}%` }}
              />
            </div>
          </div>
          <div className="text-[10px] text-on-surface-variant pt-3 border-t border-outline-variant/40 mt-3">
            Weight: {normWeights.projects}% • Architectural complexity & production impact
          </div>
        </Card>

        {/* Pillar 4: Proof of Work */}
        <Card className="flex flex-col justify-between p-4 border border-outline-variant/60">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-secondary uppercase">4. Code & Projects</span>
              <span className="material-symbols-outlined text-emerald-600 text-[18px]">verified</span>
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-2">
              {candidate.pillarScores?.proof_of_work ?? 0}%
            </div>
            <div className="w-full bg-surface-container rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-emerald-600 h-full rounded-full"
                style={{ width: `${candidate.pillarScores?.proof_of_work ?? 0}%` }}
              />
            </div>
          </div>
          <div className="text-[10px] text-on-surface-variant pt-3 border-t border-outline-variant/40 mt-3 flex items-center justify-between">
            <span>Weight: {normWeights.proof_of_work}% • Repos, deployed apps &amp; coding profiles</span>
            {isGhVerified && (
              <span className="text-emerald-700 font-bold flex items-center gap-0.5">
                <span className="material-symbols-outlined text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
                GitHub Verified
              </span>
            )}
          </div>
        </Card>
      </div>

      {/* AI Explanation & Decision Engine */}
      <Card className="space-y-4 border border-outline-variant/70">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[22px]">psychology</span>
            <h2 className="text-base font-bold text-on-surface">
              Match Summary & Rationale
            </h2>
          </div>
          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${tierInfo?.bgColor || 'bg-primary-fixed border-primary/20'} ${tierInfo?.color || 'text-primary'}`}>
            {tierInfo?.tier || 'Evaluated'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          {/* What happened? */}
          <div className="bg-surface-container-low p-3.5 rounded-xl space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
              <span className="material-symbols-outlined text-[16px]">info</span>
              What Happened?
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {candidate.aiSummary?.whatHappened}
            </p>
          </div>

          {/* Why? */}
          <div className="bg-surface-container-low p-3.5 rounded-xl space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
              <span className="material-symbols-outlined text-[16px]">fact_check</span>
              Why? (Facts & Evidence)
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {candidate.aiSummary?.why}
            </p>
          </div>

          {/* What does it mean? */}
          <div className="bg-surface-container-low p-3.5 rounded-xl space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
              <span className="material-symbols-outlined text-[16px]">lightbulb</span>
              What Does It Mean?
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {candidate.aiSummary?.whatItMeans}
            </p>
          </div>
        </div>
      </Card>

      {/* Two Column Layout: Skills & Proof of Work vs Experience & Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Skills & Unified GitHub Verification */}
        <div className="space-y-6">
          <CandidateSkillsAlignmentCard
            candidate={candidate}
            requiredTotal={job?.requiredSkills?.length}
          />
          <CandidateVerificationCard candidate={candidate} />
        </div>

        {/* Right Column: Experience History & Recruiter Notes */}
        <div className="space-y-6">
          {/* Experience History */}
          <Card className="space-y-4 border border-outline-variant/60">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[18px]">history_edu</span>
                Career Progression & Tenure Fit
              </h2>
              <span className="text-xs text-on-surface-variant font-medium">
                {candidate.education}
              </span>
            </div>

            <div className="space-y-3">
              {candidate.experienceHistory?.map((exp, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/50 space-y-1 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-on-surface">{exp.role}</span>
                    <span className="text-[11px] text-secondary font-medium shrink-0">{exp.period}</span>
                  </div>
                  <div className="text-primary font-semibold text-[11px]">{exp.company}</div>
                  <p className="text-on-surface-variant text-[11px] leading-relaxed pt-1">
                    {exp.highlights}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          {/* Recruiter Private Notes */}
          <Card className="space-y-4 border border-outline-variant/60">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[18px]">notes</span>
                Evaluation Notes & Activity
              </h2>
              <span className="text-xs text-on-surface-variant font-semibold">
                {candidate.notes?.length || 0} Notes
              </span>
            </div>

            {/* Note Input */}
            <form onSubmit={handleAddNote} className="space-y-2">
              <textarea
                rows="2"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Log internal feedback, interview debriefs, or compensation notes..."
                className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-2.5 text-xs text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-primary text-on-primary text-xs font-semibold rounded-lg hover:opacity-95 shadow-sm"
                >
                  Post Note
                </button>
              </div>
            </form>

            {/* Notes List */}
            <div className="space-y-2 pt-1">
              {candidate.notes?.map((n) => (
                <div
                  key={n.id}
                  className="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-on-surface">{n.author}</span>
                    <span className="text-on-surface-variant">{n.date}</span>
                  </div>
                  <p className="text-secondary text-xs">{n.text}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
