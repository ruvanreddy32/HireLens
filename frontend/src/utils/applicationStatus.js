import {
  ALLOWED_STATUS_TRANSITIONS,
  RECRUITER_EDITABLE_STATUSES,
} from '@hirelens/contracts'

/**
 * Shared Model A hiring pipeline status helpers (forward-only transitions).
 * Progression: Applied -> Under Review -> Shortlisted -> Interviewing -> Rejected
 * Candidate withdrawal (`Withdrawn`) and initial scoring (`Evaluating` / `PROCESSING`) are locked for recruiters.
 */

export const PIPELINE_STAGE_OPTIONS = RECRUITER_EDITABLE_STATUSES.map((status) => toUIStatus(status))

export function submittedResumeName(application, resumes = []) {
  const original = resumes.find((resume) => resume.id === application.resumeId)
  return application.resumeFileName || original?.fileName || 'Resume unavailable'
}

/**
 * Maps a UI or mixed-case status label to the canonical ApplicationStatus enum value.
 */
export function toBackendStatus(status) {
  if (!status) return 'APPLIED'
  const s = String(status).toUpperCase().trim()
  if (s === 'PROCESSING' || s === 'EVALUATING') return 'PROCESSING'
  if (s === 'WITHDRAWN') return 'WITHDRAWN'
  if (s.includes('SHORT')) return 'SHORTLISTED'
  if (s.includes('INTERVIEW')) return 'INTERVIEWING'
  if (s.includes('REVIEW')) return 'REVIEWING'
  if (s.includes('REJECT')) return 'REJECTED'
  return 'APPLIED'
}

/**
 * Maps a backend ApplicationStatus enum value to its exact 1-to-1 UI display label.
 */
export function toUIStatus(backendStatus) {
  switch (String(backendStatus || '').toUpperCase()) {
    case 'PROCESSING':
      return 'Evaluating'
    case 'REVIEWING':
      return 'Under Review'
    case 'SHORTLISTED':
      return 'Shortlisted'
    case 'INTERVIEWING':
      return 'Interviewing'
    case 'REJECTED':
      return 'Rejected'
    case 'WITHDRAWN':
      return 'Withdrawn'
    case 'APPLIED':
    default:
      return 'Applied'
  }
}

export const ALLOWED_UI_TRANSITIONS = Object.fromEntries(
  Object.entries(ALLOWED_STATUS_TRANSITIONS).map(([from, nextList]) => [
    toUIStatus(from),
    nextList.map((next) => toUIStatus(next)),
  ])
)

export function isTerminalOrLockedStatus(status) {
  const backendStatus = toBackendStatus(status)
  return (ALLOWED_STATUS_TRANSITIONS[backendStatus] || []).length === 0
}

export function canTransitionUIStatus(currentStatus, targetStatus) {
  const fromStatus = toBackendStatus(currentStatus)
  const nextStatus = toBackendStatus(targetStatus)
  if (fromStatus === nextStatus) return false
  return (ALLOWED_STATUS_TRANSITIONS[fromStatus] || []).includes(nextStatus)
}
