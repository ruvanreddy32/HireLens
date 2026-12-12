import { useMemo, useState } from 'react'
import { MAX_RESUMES } from '@hirelens/contracts'
import { Link } from 'react-router-dom'
import RelevanceBadge from '../ui/RelevanceBadge'

/**
 * Shared Apply Job Modal used by both JobBoard and JobDetails.
 * Supports full resume picker as well as compact 1-click recommended-resume confirmation.
 */
export default function ApplyJobModal(props) {
  if (!props.job) return null

  return (
    <ApplyJobModalContent
      key={`${props.job.id}-${props.quickConfirm ? 'quick' : 'full'}`}
      {...props}
    />
  )
}

function ApplyJobModalContent({
  job,
  resumes = [],
  maxResumes = MAX_RESUMES,
  initialResumeId = null,
  quickConfirm = false,
  applyToJob,
  applyingJobId = null,
  onClose,
}) {
  const rankedResumes = useMemo(() => {
    if (!job || resumes.length === 0) return []

    const relevanceByResumeId = new Map(
      (job.relevance?.perResume || []).map((entry, idx) => [entry.resumeId, { ...entry, rankIndex: idx }])
    )
    const fallbackTotal = Array.isArray(job.requiredSkills) ? job.requiredSkills.length : 0

    return [...resumes]
      .map((resume) => {
        const rel = relevanceByResumeId.get(resume.id)
        const parseStatus = String(resume.parseStatus || '').toUpperCase()
        const isReady = parseStatus === 'COMPLETED'
        return {
          ...resume,
          tier: rel?.tier || 'UNRATED',
          label: rel?.label || null,
          matchedCount: rel?.matchedCount ?? 0,
          totalRequired: rel?.totalRequired ?? fallbackTotal,
          meetsExperience: rel?.meetsExperience ?? false,
          isBestFit: Boolean(rel?.isBestFit) || resume.id === job.relevance?.bestResumeId,
          rankIndex: isReady ? (rel?.rankIndex ?? 500) : 1000,
        }
      })
      .sort((a, b) => {
        if (a.rankIndex !== b.rankIndex) return a.rankIndex - b.rankIndex
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1
        return 0
      })
  }, [resumes, job])

  const defaultResumeId =
    initialResumeId ||
    job?.relevance?.bestResumeId ||
    rankedResumes.find((r) => String(r.parseStatus || '').toUpperCase() === 'COMPLETED')?.id ||
    resumes.find((r) => r.isPrimary)?.id ||
    resumes[0]?.id ||
    null

  const [selectedResumeId, setSelectedResumeId] = useState(defaultResumeId)
  const [showPicker, setShowPicker] = useState(!quickConfirm || !defaultResumeId)
  const [applyError, setApplyError] = useState(null)

  const selectedResume =
    rankedResumes.find((r) => r.id === selectedResumeId) ||
    resumes.find((r) => r.id === selectedResumeId) ||
    null

  const handleConfirmApplication = async (e) => {
    e.preventDefault()
    if (!selectedResumeId) {
      setApplyError('Please select a resume to apply with.')
      return
    }

    const targetResume = resumes.find((r) => r.id === selectedResumeId)
    if (!targetResume) {
      setApplyError('Selected resume not found.')
      return
    }

    const parseStatus = String(targetResume.parseStatus || '').toUpperCase()
    if (parseStatus === 'PROCESSING') {
      setApplyError('This resume is still being processed. Wait a moment or pick another ready resume.')
      return
    }
    if (parseStatus === 'FAILED') {
      setApplyError('This resume failed parsing. Please select another resume or re-upload in Resume Manager.')
      return
    }

    setApplyError(null)

    try {
      await applyToJob({
        jobId: job.id,
        resumeId: targetResume.id,
      })

      onClose()
    } catch (err) {
      setApplyError(err.message || 'Submission failed')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-sm overflow-y-auto">
      <form
        onSubmit={handleConfirmApplication}
        className="bg-surface-container-lowest rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-outline-variant space-y-5 my-8 max-h-[90vh] overflow-y-auto"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant">
          <div>
            <h2 className="text-base font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">send</span>
              Submit Application
            </h2>
            <p className="text-xs text-secondary mt-0.5">
              Role: <span className="font-semibold text-on-surface">{job.title}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {applyError && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{applyError}</span>
          </div>
        )}

        {/* Quick Recommended Confirmation OR Full Resume Picker */}
        {!showPicker && selectedResume ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-secondary uppercase tracking-wider">
                Selected Recommended Resume
              </span>
              {resumes.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowPicker(true)}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Choose another resume
                </button>
              )}
            </div>

            <div className="p-3.5 rounded-xl border border-primary bg-blue-50/40 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-on-surface truncate">
                    {selectedResume.title}
                  </span>
                  {selectedResume.isBestFit && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-0.5">
                      <span className="material-symbols-outlined text-[11px]">auto_awesome</span>
                      Best Fit
                    </span>
                  )}
                  {selectedResume.isPrimary && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-primary/10 text-primary">
                      Primary
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-secondary truncate">
                  Matches {selectedResume.matchedCount} of {selectedResume.totalRequired} required skills
                  {job.minExperience > 0 && (
                    <> • {selectedResume.meetsExperience ? `Meets ${job.minExperience}+ yrs` : `Requires ${job.minExperience}+ yrs`}</>
                  )}
                </p>
              </div>

              <div className="shrink-0">
                <RelevanceBadge relevance={selectedResume} />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-secondary uppercase tracking-wider">
                Choose a Resume (from your {resumes.length}/{maxResumes} resumes)
              </label>
              <Link
                to="/resume"
                target="_blank"
                className="text-[11px] font-semibold text-primary hover:underline flex items-center gap-0.5"
              >
                Manage Resumes
                <span className="material-symbols-outlined text-[12px]">open_in_new</span>
              </Link>
            </div>

            {resumes.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-outline-variant text-center space-y-2">
                <p className="text-xs text-secondary">You haven't uploaded any resumes yet.</p>
                <Link
                  to="/resume"
                  className="inline-block px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
                >
                  Go to Resume Manager
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {rankedResumes.map((resume) => {
                  const isSelected = selectedResumeId === resume.id
                  const parseStatus = String(resume.parseStatus || '').toUpperCase()
                  const isUnavailable = parseStatus === 'PROCESSING' || parseStatus === 'FAILED'

                  return (
                    <div
                      key={resume.id}
                      onClick={() => !isUnavailable && setSelectedResumeId(resume.id)}
                      className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        isUnavailable
                          ? 'opacity-55 cursor-not-allowed border-outline-variant/50 bg-surface-container-low'
                          : isSelected
                          ? 'border-primary bg-blue-50/50 shadow-xs cursor-pointer'
                          : 'border-outline-variant/70 hover:border-outline-variant bg-surface-container-lowest cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="radio"
                          name="resumeSelection"
                          checked={isSelected}
                          disabled={isUnavailable}
                          onChange={() => !isUnavailable && setSelectedResumeId(resume.id)}
                          className="text-primary focus:ring-primary h-4 w-4"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-on-surface truncate">
                              {resume.title}
                            </span>
                            {resume.isBestFit && !isUnavailable && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-0.5">
                                <span className="material-symbols-outlined text-[11px]">auto_awesome</span>
                                Recommended Fit
                              </span>
                            )}
                            {resume.isPrimary && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-primary/10 text-primary">
                                Primary
                              </span>
                            )}
                            {isUnavailable && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800">
                                {parseStatus === 'PROCESSING' ? 'Parsing...' : 'Parse Failed'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-secondary truncate">
                            {isUnavailable ? (
                              parseStatus === 'PROCESSING' ? 'Waiting for resume parsing to finish' : 'Unable to parse this resume'
                            ) : (
                              <>
                                Matches {resume.matchedCount} of {resume.totalRequired} required skills
                                {job.minExperience > 0 && (
                                  <> • {resume.meetsExperience ? `Meets ${job.minExperience}+ yrs` : `Requires ${job.minExperience}+ yrs`}</>
                                )}
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <RelevanceBadge relevance={resume} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* Application Notice */}
        <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-on-surface">
            <span className="material-symbols-outlined text-[17px] text-primary">info</span>
            <span>Application Notice</span>
          </div>
          <p className="text-[11px] text-secondary leading-relaxed">
            You can submit one application per opening. You can withdraw anytime before a final decision from{' '}
            <strong className="text-on-surface">My Applications</strong>.
          </p>
        </div>

        {/* Actions */}
        <div className="pt-2 border-t border-outline-variant flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-outline-variant text-xs font-semibold hover:bg-surface-container transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!selectedResumeId || applyingJobId !== null}
            className={`px-5 py-2.5 rounded-xl font-semibold text-xs flex items-center gap-2 shadow-xs transition-all ${
              !selectedResumeId || applyingJobId !== null
                ? 'bg-surface-container text-outline opacity-60 cursor-not-allowed'
                : 'bg-primary text-on-primary hover:opacity-90 active:scale-95'
            }`}
          >
            {applyingJobId !== null ? (
              <>
                <span className="material-symbols-outlined text-[16px] animate-spin">
                  progress_activity
                </span>
                Submitting Application...
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                Submit Application
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
