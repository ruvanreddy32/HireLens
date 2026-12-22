import { useCallback } from 'react'
import { configureStore } from '@reduxjs/toolkit'
import { MAX_RESUMES } from '@hirelens/contracts'
import { useDispatch, useSelector } from 'react-redux'
import authReducer, { loginUser, registerUser, logoutUser, initializeAuth, clearAuthError } from './slices/authSlice'
import uiReducer, { setSidebarOpen, toggleSidebar, setPageTitle } from './slices/uiSlice'
import recruiterReducer, {
  setSelectedJobId,
  setSearchTerm,
  setFilterScoreTier,
  setFilterStatus,
  addCandidateNote as addCandidateNoteAction,
  toggleCandidateSelection as toggleCandidateSelectionAction,
  selectAllCandidates as selectAllCandidatesAction,
  toggleCompareCandidate as toggleCompareCandidateAction,
  clearComparison as clearComparisonAction,
  fetchRecruiterData,
  createJobBackend,
  updateJobBackend,
  deleteJobBackend,
  changeApplicationStatusBackend,
  refreshJobRanking,
  withJobRanking,
  selectRankedCandidates,
} from './slices/recruiterSlice'
import { canTransitionUIStatus } from '../utils/applicationStatus'
import { api } from '../services/api'
import { seekerApi } from './seekerApi'

import jobSeekerReducer, {
  addResume as addResumeAction,
  deleteResumeAsync,
  setPrimaryResumeAsync,
  setJobSeekerError as setJobSeekerErrorAction,
  clearJobSeekerError as clearJobSeekerErrorAction,
  clearJobSeekerSuccess as clearJobSeekerSuccessAction,
  withdrawApplicationAsync,
  savePersonalNoteAsync,
  fetchJobSeekerData,
  fetchJobsPage,
  applyToJobAsync,
} from './slices/jobSeekerSlice'

async function unwrapThunk(actionPromise) {
  try {
    return await actionPromise.unwrap()
  } catch (err) {
    if (err instanceof Error) throw err
    throw new Error(typeof err === 'string' ? err : err?.message || 'Request failed', {
      cause: err,
    })
  }
}

export const store = configureStore({
  reducer: {
    auth: authReducer,
    ui: uiReducer,
    recruiter: recruiterReducer,
    jobSeeker: jobSeekerReducer,
    [seekerApi.reducerPath]: seekerApi.reducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(seekerApi.middleware),
})

export const useAppDispatch = () => useDispatch()
export const useAppSelector = useSelector

/**
 * useAuthStore Hook — Connected to real NestJS backend auth
 */
export function useAuthStore() {
  const dispatch = useDispatch()
  const { user, role, isAuthenticated, loading, error } = useSelector((state) => state.auth)

  const login = useCallback((credentials) => dispatch(loginUser(credentials)), [dispatch])
  const register = useCallback((data) => dispatch(registerUser(data)), [dispatch])
  const logoutFn = useCallback(() => dispatch(logoutUser()), [dispatch])
  const initializeAuthFn = useCallback(() => dispatch(initializeAuth()), [dispatch])
  const clearError = useCallback(() => dispatch(clearAuthError()), [dispatch])

  return {
    user,
    role,
    isAuthenticated,
    loading,
    error,
    login,
    register,
    logout: logoutFn,
    initializeAuth: initializeAuthFn,
    clearError,
  }
}

/**
 * useUIStore Hook
 */
export function useUIStore() {
  const dispatch = useDispatch()
  const { sidebarOpen, pageTitle } = useSelector((state) => state.ui)

  const handleSetSidebarOpen = useCallback((open) => dispatch(setSidebarOpen(open)), [dispatch])
  const handleToggleSidebar = useCallback(() => dispatch(toggleSidebar()), [dispatch])
  const handleSetPageTitle = useCallback((title) => dispatch(setPageTitle(title)), [dispatch])

  return {
    sidebarOpen,
    pageTitle,
    setSidebarOpen: handleSetSidebarOpen,
    toggleSidebar: handleToggleSidebar,
    setPageTitle: handleSetPageTitle,
  }
}

/**
 * useRecruiterStore Hook — Connected to real NestJS backend /jobs and /applications
 */
export function useRecruiterStore() {
  const dispatch = useDispatch()
  const recruiter = useSelector((state) => state.recruiter)
  const currentUserName = useSelector((state) => state.auth.user?.name)

  const fetchData = useCallback((force = false) => dispatch(fetchRecruiterData(force)), [dispatch])
  const setSelectedJobIdFn = useCallback((id) => dispatch(setSelectedJobId(id)), [dispatch])
  const setSearchTermFn = useCallback((term) => dispatch(setSearchTerm(term)), [dispatch])
  const setFilterScoreTierFn = useCallback((val) => dispatch(setFilterScoreTier(val)), [dispatch])
  const setFilterStatusFn = useCallback((val) => dispatch(setFilterStatus(val)), [dispatch])
  const getEffectiveWeights = useCallback(
    (jobId) => recruiter.rankings[jobId]?.effectiveWeights ?? {},
    [recruiter.rankings],
  )
  const getCandidateRanking = useCallback((candidate) => {
    if (!candidate) return null
    const row = recruiter.rankings[candidate.jobId]?.candidates.find((item) => item.applicationId === candidate.id)
    return withJobRanking(candidate, row)
  }, [recruiter.rankings])
  const refreshRanking = useCallback((jobId) => dispatch(refreshJobRanking(jobId)), [dispatch])

  const createJob = useCallback((jobData) => unwrapThunk(dispatch(createJobBackend(jobData))), [dispatch])
  const updateJob = useCallback(
    (jobId, updates) => unwrapThunk(dispatch(updateJobBackend({ jobId, updates }))),
    [dispatch]
  )
  const toggleJobStatus = useCallback(
    (jobId) => {
      const current = recruiter.jobs.find((j) => j.id === jobId)
      if (current) {
        const nextStatus = current.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
        return unwrapThunk(
          dispatch(
            updateJobBackend({
              jobId,
              updates: { status: nextStatus, isActive: nextStatus === 'ACTIVE' },
            })
          )
        )
      }
      return Promise.resolve()
    },
    [dispatch, recruiter.jobs]
  )
  const deleteJob = useCallback((jobId) => unwrapThunk(dispatch(deleteJobBackend(jobId))), [dispatch])

  const updateCandidateStatus = useCallback(
    (candidateId, newStatus) => {
      const candidate = recruiter.candidates.find((c) => c.id === candidateId)
      if (candidate && canTransitionUIStatus(candidate.status, newStatus)) {
        dispatch(
          changeApplicationStatusBackend({
            jobId: candidate.jobId,
            applicationId: candidateId,
            status: newStatus,
          })
        )
      }
    },
    [dispatch, recruiter.candidates]
  )
  const addCandidateNote = useCallback(
    (candidateId, noteText, author) => {
      const resolvedAuthor = author || currentUserName || 'Recruiter'
      dispatch(addCandidateNoteAction({ candidateId, noteText, author: resolvedAuthor }))
      const candidate = recruiter.candidates.find((c) => c.id === candidateId)
      if (candidate?.jobId) {
        api.addCandidateNote(candidate.jobId, candidateId, noteText).catch(() => null)
      }
    },
    [dispatch, recruiter.candidates, currentUserName]
  )
  const toggleCandidateSelection = useCallback(
    (candidateId) => dispatch(toggleCandidateSelectionAction(candidateId)),
    [dispatch]
  )
  const selectAllCandidates = useCallback(
    (jobId, select) => dispatch(selectAllCandidatesAction({ jobId, select })),
    [dispatch]
  )
  const batchUpdateStatus = useCallback(
    (candidateIds, newStatus) => {
      candidateIds.forEach((id) => {
        const candidate = recruiter.candidates.find((c) => c.id === id)
        if (candidate && canTransitionUIStatus(candidate.status, newStatus)) {
          dispatch(
            changeApplicationStatusBackend({
              jobId: candidate.jobId,
              applicationId: id,
              status: newStatus,
            })
          )
        }
      })
    },
    [dispatch, recruiter.candidates]
  )
  const toggleCompareCandidate = useCallback(
    (candidateId) => dispatch(toggleCompareCandidateAction(candidateId)),
    [dispatch]
  )
  const clearComparison = useCallback(() => dispatch(clearComparisonAction()), [dispatch])

  const getRankedCandidates = useCallback(
    (targetJobId = null) => selectRankedCandidates({ recruiter }, targetJobId),
    [recruiter]
  )

  return {
    jobs: recruiter.jobs,
    candidates: recruiter.candidates,
    selectedJobId: recruiter.selectedJobId,
    rankings: recruiter.rankings,
    rankingErrors: recruiter.rankingErrors,
    searchTerm: recruiter.searchTerm,
    filterScoreTier: recruiter.filterScoreTier,
    filterStatus: recruiter.filterStatus,
    comparedCandidateIds: recruiter.comparedCandidateIds,
    loading: recruiter.loading,
    error: recruiter.error,

    fetchRecruiterData: fetchData,
    setSelectedJobId: setSelectedJobIdFn,
    setSearchTerm: setSearchTermFn,
    setFilterScoreTier: setFilterScoreTierFn,
    setFilterStatus: setFilterStatusFn,
    refreshRanking,
    getEffectiveWeights,
    getCandidateRanking,
    createJob,
    updateJob,
    toggleJobStatus,
    deleteJob,
    updateCandidateStatus,
    addCandidateNote,
    toggleCandidateSelection,
    selectAllCandidates,
    batchUpdateStatus,
    toggleCompareCandidate,
    clearComparison,
    getRankedCandidates,
  }
}

/**
 * useJobSeekerStore Hook — Manages resumes, immutable applications, and live job data
 */
export function useJobSeekerStore() {
  const dispatch = useDispatch()
  const jobSeeker = useSelector((state) => state.jobSeeker)

  const fetchData = useCallback(
    (force = false) => dispatch(fetchJobSeekerData(force)),
    [dispatch]
  )
  const fetchJobs = useCallback(
    (params = {}) => dispatch(fetchJobsPage(params)),
    [dispatch]
  )
  const addResume = useCallback(
    (resumeData) => dispatch(addResumeAction(resumeData)),
    [dispatch]
  )
  const deleteResume = useCallback(
    (resumeId) => unwrapThunk(dispatch(deleteResumeAsync(resumeId))),
    [dispatch]
  )
  const setPrimaryResume = useCallback(
    (resumeId) => unwrapThunk(dispatch(setPrimaryResumeAsync(resumeId))),
    [dispatch]
  )
  const setError = useCallback((msg) => dispatch(setJobSeekerErrorAction(msg)), [dispatch])
  const clearError = useCallback(() => dispatch(clearJobSeekerErrorAction()), [dispatch])
  const clearSuccess = useCallback(() => dispatch(clearJobSeekerSuccessAction()), [dispatch])
  const applyToJob = useCallback(
    ({ jobId, resumeId, file }) => unwrapThunk(dispatch(applyToJobAsync({ jobId, resumeId, file }))),
    [dispatch]
  )
  const withdrawApplication = useCallback(
    ({ applicationId, reason }) =>
      unwrapThunk(dispatch(withdrawApplicationAsync({ applicationId, reason }))),
    [dispatch]
  )
  const savePersonalNote = useCallback(
    ({ applicationId, noteText }) =>
      unwrapThunk(dispatch(savePersonalNoteAsync({ applicationId, noteText }))),
    [dispatch]
  )
  const hasAppliedToJob = useCallback(
    (jobId) => jobSeeker.applications.some((app) => app.jobId === jobId),
    [jobSeeker.applications]
  )
  const getApplicationForJob = useCallback(
    (jobId) => jobSeeker.applications.find((app) => app.jobId === jobId),
    [jobSeeker.applications]
  )

  return {
    resumes: jobSeeker.resumes,
    activeJobs: jobSeeker.activeJobs,
    jobsPagination: jobSeeker.jobsPagination,
    jobsLoading: jobSeeker.jobsLoading,
    applications: jobSeeker.applications,
    loading: jobSeeker.loading,
    applyingJobId: jobSeeker.applyingJobId,
    error: jobSeeker.error,
    successMessage: jobSeeker.successMessage,
    maxResumes: MAX_RESUMES,

    fetchData,
    fetchJobs,
    addResume,
    deleteResume,
    setPrimaryResume,
    setError,
    clearError,
    clearSuccess,
    applyToJob,
    withdrawApplication,
    savePersonalNote,
    hasAppliedToJob,
    getApplicationForJob,
  }
}
