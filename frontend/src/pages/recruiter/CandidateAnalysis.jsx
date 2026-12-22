import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useRecruiterStore } from '../../store/recruiterStore'
import StatusBadge from '../../components/ui/StatusBadge'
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
    if (loading) {
      return (
        <div className="p-8 max-w-5xl mx-auto py-24 text-center space-y-2">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-secondary" role="status">
            Loading applicant…
          </p>
        </div>
      )
    }

    return (
      <div className="p-8 max-w-xl mx-auto my-12 text-center space-y-3 text-on-surface-variant">
        <h2 className="text-lg font-bold text-on-surface">Candidate not found</h2>
        <Link
          to="/recruiter/jobs"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          Return to Job Postings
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

  const pillars = [
    {
      key: 'skills',
      label: 'Skills',
      score: candidate.pillarScores?.skills ?? 0,
      weight: normWeights.skills,
      barColor: 'bg-primary',
      textColor: 'text-primary',
    },
    {
      key: 'experience',
      label: 'Experience',
      score: candidate.pillarScores?.experience ?? 0,
      weight: normWeights.experience,
      barColor: 'bg-blue-600',
      textColor: 'text-blue-700',
    },
    {
      key: 'projects',
      label: 'Projects',
      score: candidate.pillarScores?.projects ?? 0,
      weight: normWeights.projects,
      barColor: 'bg-purple-600',
      textColor: 'text-purple-700',
    },
    {
      key: 'proof_of_work',
      label: 'Code & Projects',
      score: candidate.pillarScores?.proof_of_work ?? 0,
      weight: normWeights.proof_of_work,
      barColor: 'bg-emerald-600',
      textColor: 'text-emerald-700',
    },
  ]

  const summaryParts = [
    candidate.aiSummary?.whatHappened,
    candidate.aiSummary?.why,
    candidate.aiSummary?.whatItMeans,
  ].filter(Boolean)

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto pb-24 space-y-5">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-secondary flex-wrap">
          <Link
            to={job ? `/recruiter/jobs/${job.id}/candidates` : '/recruiter/jobs'}
            className="hover:text-primary inline-flex items-center gap-1 font-semibold transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            Back to Candidates
          </Link>
          {job?.title && (
            <>
              <span className="text-outline">·</span>
              <span className="text-on-surface-variant font-medium">{job.title}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <ResumePdfButton
            key={candidate.id}
            jobId={candidate.jobId}
            applicationId={candidate.id}
            fileName={candidate.resumeFileName || `${candidate.name}-resume.pdf`}
          />
          <button
            type="button"
            onClick={() => window.print()}
            title="Print Summary"
            aria-label="Print summary"
            className="p-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-secondary hover:bg-surface-container-low transition-colors inline-flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[16px]">print</span>
          </button>
        </div>
      </div>

      {/* Unified Candidate Analysis Sheet */}
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card overflow-hidden">
        {/* Header Band */}
        <header className="p-6 sm:p-8 border-b border-outline-variant/60 bg-gradient-to-r from-surface-container-lowest via-surface-container-lowest to-surface-container-low/60 space-y-4">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
            <div className="flex items-start gap-4 min-w-0">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-lg shadow-subtle shrink-0 ${candidate.avatarColor}`}
              >
                {candidate.initials}
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-bold text-on-surface tracking-tight">
                    {candidate.name}
                  </h1>
                  <StatusBadge status={candidate.status} />
                  {tierInfo?.tier && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${tierInfo.bgColor} ${tierInfo.color}`}
                    >
                      {tierInfo.tier}
                    </span>
                  )}
                  {isGhVerified && (
                    <a
                      href={
                        ghTelemetry.profile_url ||
                        `https://github.com/${ghTelemetry.github_username}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                    >
                      <span
                        className="material-symbols-outlined text-[13px]"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        verified
                      </span>
                      <span>@{ghTelemetry.github_username}</span>
                    </a>
                  )}
                </div>

                <p className="text-xs text-secondary flex items-center gap-x-2 gap-y-0.5 flex-wrap">
                  <span className="font-medium text-on-surface-variant">
                    {[candidate.role, candidate.company].filter(Boolean).join(' · ')}
                  </span>
                  {candidate.yearsExp ? (
                    <>
                      <span className="text-outline">·</span>
                      <span>{candidate.yearsExp} yrs exp</span>
                    </>
                  ) : null}
                  {candidate.location && (
                    <>
                      <span className="text-outline">·</span>
                      <span>{candidate.location}</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Stage Selector */}
            <div className="shrink-0 flex items-center gap-2 bg-surface-container-low px-3 py-1.5 rounded-xl border border-outline-variant/80 self-start">
              <span className="text-xs font-semibold text-secondary">Stage:</span>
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

          {/* Contact Links */}
          <div className="pt-3 border-t border-outline-variant/50">
            <CandidateContactLinks candidate={candidate} />
          </div>
        </header>

        {/* Unified Horizontal Scores Strip */}
        <section
          aria-label="Evaluation scores"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-b border-outline-variant/60 bg-surface-container-low/40"
        >
          {/* Overall */}
          <div className="min-w-0 px-5 py-4 border-b sm:border-r lg:border-b-0 border-outline-variant/60 flex flex-col justify-center">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
              Overall Match
            </span>
            {overallScore === null ? (
              <span className="text-sm font-bold text-on-surface mt-1">
                {evaluationLabel(candidate.evaluationStatus)}
              </span>
            ) : (
              <span className="text-2xl font-bold text-primary leading-tight mt-0.5">
                {Math.round(overallScore)}%
              </span>
            )}
            {candidate.failedSections?.length > 0 && (
              <span className="text-[10px] text-amber-700 mt-0.5">
                Incomplete: {candidate.failedSections.join(', ')}
              </span>
            )}
          </div>

          {pillars.map((pillar, idx) => (
            <div
              key={pillar.key}
              className={`min-w-0 px-5 py-4 flex flex-col justify-center ${
                idx < pillars.length - 1
                  ? 'border-b lg:border-b-0 lg:border-r border-outline-variant/60'
                  : ''
              } ${idx % 2 === 1 ? 'sm:border-r lg:border-r' : ''}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary truncate">
                  {pillar.label}
                </span>
                <span className="text-[10px] text-outline shrink-0">{pillar.weight}%</span>
              </div>
              <span className={`text-xl font-bold leading-tight mt-0.5 ${pillar.textColor}`}>
                {Math.round(pillar.score)}%
              </span>
              <div className="w-full bg-outline-variant/40 rounded-full h-1 mt-2 overflow-hidden">
                <div
                  className={`${pillar.barColor} h-full rounded-full`}
                  style={{ width: `${pillar.score}%` }}
                />
              </div>
            </div>
          ))}
        </section>

        {/* Match Summary Band */}
        {summaryParts.length > 0 && (
          <section className="p-6 sm:p-8 border-b border-outline-variant/60 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
            <div className="md:col-span-3">
              <h2 className="text-sm font-bold text-on-surface">Match Summary</h2>
            </div>
            <div className="md:col-span-9 space-y-2 text-sm leading-relaxed text-on-surface-variant max-w-prose">
              {summaryParts.map((text, idx) => (
                <p key={idx}>{text}</p>
              ))}
            </div>
          </section>
        )}

        {/* Skills Alignment Band */}
        <section className="p-6 sm:p-8 border-b border-outline-variant/60 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
          <div className="md:col-span-3">
            <h2 className="text-sm font-bold text-on-surface">Skills Alignment</h2>
          </div>
          <div className="md:col-span-9">
            <CandidateSkillsAlignmentCard
              candidate={candidate}
              requiredTotal={job?.requiredSkills?.length}
            />
          </div>
        </section>

        {/* Experience Band */}
        <section className="p-6 sm:p-8 border-b border-outline-variant/60 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
          <div className="md:col-span-3 space-y-1">
            <h2 className="text-sm font-bold text-on-surface">Experience</h2>
            {candidate.education && (
              <p className="text-[11px] text-secondary leading-snug">{candidate.education}</p>
            )}
          </div>
          <div className="md:col-span-9">
            {candidate.experienceHistory?.length > 0 ? (
              <div className="divide-y divide-outline-variant/50">
                {candidate.experienceHistory.map((exp, idx) => (
                  <div key={idx} className={idx === 0 ? 'pb-4 space-y-1' : 'py-4 space-y-1'}>
                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                      <span className="text-sm font-bold text-on-surface">
                        {exp.role}
                        {exp.company && (
                          <span className="font-medium text-primary"> · {exp.company}</span>
                        )}
                      </span>
                      <span className="text-xs text-secondary shrink-0">{exp.period}</span>
                    </div>
                    {exp.highlights && (
                      <p className="text-xs text-on-surface-variant leading-relaxed">
                        {exp.highlights}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-secondary italic">No experience entries extracted.</p>
            )}
          </div>
        </section>

        {/* Verification & Proof of Work Band */}
        <section className="p-6 sm:p-8 border-b border-outline-variant/60 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
          <div className="md:col-span-3">
            <h2 className="text-sm font-bold text-on-surface">Verification</h2>
          </div>
          <div className="md:col-span-9">
            <CandidateVerificationCard candidate={candidate} />
          </div>
        </section>

        {/* Internal Recruiter Notes Band */}
        <section className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
          <div className="md:col-span-3 space-y-1">
            <h2 className="text-sm font-bold text-on-surface">Internal Notes</h2>
            <p className="text-[11px] text-secondary">
              {candidate.notes?.length || 0} note{candidate.notes?.length === 1 ? '' : 's'} · Team only
            </p>
          </div>
          <div className="md:col-span-9 space-y-4">
            <form onSubmit={handleAddNote} className="space-y-2">
              <textarea
                rows={2}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Log internal feedback, interview debriefs, or compensation notes..."
                className="w-full bg-surface-container-low border border-outline-variant/80 rounded-xl px-3 py-2.5 text-xs text-on-surface focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!noteText.trim()}
                  className="px-4 py-1.5 bg-primary text-on-primary text-xs font-semibold rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  Post Note
                </button>
              </div>
            </form>

            {candidate.notes?.length > 0 && (
              <div className="divide-y divide-outline-variant/50 border-t border-outline-variant/50">
                {candidate.notes.map((n) => (
                  <div key={n.id} className="py-3 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-on-surface">{n.author}</span>
                      <span className="text-secondary">{n.date}</span>
                    </div>
                    <p className="text-on-surface-variant leading-relaxed">{n.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
