import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { MAX_RESUMES } from '@hirelens/contracts'
import { api } from '../../services/api'
import { logoutUser, clearAuth } from './authSlice'

// Clean up legacy localStorage cache from previous offline version
try {
  localStorage.removeItem('hirelens_resumes')
} catch {
  // Ignore
}

// ─── Async Thunks ──────────────────────────────────────────────────────────

const DEFAULT_PAGINATION = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPrevPage: false,
}

export const fetchJobsPage = createAsyncThunk(
  'jobSeeker/fetchJobsPage',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await api.getActiveJobs(params)
      return {
        items: Array.isArray(response?.items) ? response.items : [],
        pagination: response?.pagination || DEFAULT_PAGINATION,
      }
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to load jobs')
    }
  }
)

export const fetchJobSeekerData = createAsyncThunk(
  'jobSeeker/fetchData',
  async (force, { rejectWithValue }) => {
    try {
      const [jobsResponse, appsData, backendResumes] = await Promise.all([
        api.getActiveJobs({ page: 1, limit: 10, sortBy: 'NEWEST' }),
        api.getMyApplications(),
        api.getResumes(),
      ])

      return {
        activeJobs: Array.isArray(jobsResponse?.items) ? jobsResponse.items : [],
        jobsPagination: jobsResponse?.pagination || DEFAULT_PAGINATION,
        applications: Array.isArray(appsData) ? appsData : [],
        backendResumes: Array.isArray(backendResumes) ? backendResumes : [],
      }
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to load job seeker data')
    }
  },
  {
    condition: (force = false, { getState }) => {
      const { jobSeeker } = getState()
      // Prevent redundant network request if already loading
      if (jobSeeker.loading) {
        return false
      }
      // If we already have fresh activeJobs in store (fetched in the last 15s), skip unless force is true
      if (
        !force &&
        jobSeeker.lastFetched &&
        Date.now() - jobSeeker.lastFetched < 15000 &&
        jobSeeker.activeJobs.length > 0
      ) {
        return false
      }
      return true
    },
  }
)

export const applyToJobAsync = createAsyncThunk(
  'jobSeeker/applyToJob',
  async ({ jobId, resumeId, file }, { getState, rejectWithValue }) => {
    const state = getState().jobSeeker
    const existing = state.applications.find((a) => a.jobId === jobId)

    if (existing) {
      return rejectWithValue(
        'You have already applied to this job opening. You can only submit one application per role.'
      )
    }

    try {
      const createdApplication = await api.applyToJob(jobId, { resumeId, file })
      return {
        application: createdApplication,
        jobId,
        resumeId,
      }
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to submit application')
    }
  }
)

export const withdrawApplicationAsync = createAsyncThunk(
  'jobSeeker/withdrawApplicationAsync',
  async ({ applicationId, reason }, { rejectWithValue }) => {
    try {
      await api.withdrawApplication(applicationId, reason)
      return { applicationId, reason }
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to withdraw application')
    }
  }
)

export const savePersonalNoteAsync = createAsyncThunk(
  'jobSeeker/savePersonalNoteAsync',
  async ({ applicationId, noteText }, { rejectWithValue }) => {
    try {
      const saved = await api.setPersonalNote({ applicationId, noteText })
      return { applicationId, personalNote: saved }
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to save note')
    }
  }
)

export const deleteResumeAsync = createAsyncThunk(
  'jobSeeker/deleteResumeAsync',
  async (resumeId, { getState, rejectWithValue }) => {
    const state = getState().jobSeeker
    const target = state.resumes.find((r) => r.id === resumeId)
    if (!target) {
      return rejectWithValue('Resume not found')
    }

    try {
      await api.deleteResume(resumeId)
      return resumeId
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to delete resume')
    }
  }
)

export const setPrimaryResumeAsync = createAsyncThunk(
  'jobSeeker/setPrimaryResumeAsync',
  async (resumeId, { rejectWithValue }) => {
    try {
      await api.setPrimaryResume(resumeId)
      return resumeId
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to set primary resume')
    }
  }
)

// ─── Initial State ─────────────────────────────────────────────────────────

const initialState = {
  resumes: [],
  activeJobs: [],
  jobsPagination: DEFAULT_PAGINATION,
  jobsLoading: false,
  jobsRequestId: null,
  applications: [],
  loading: false,
  applyingJobId: null,
  error: null,
  successMessage: null,
  lastFetched: null,
}

// ─── Slice ─────────────────────────────────────────────────────────────────

export const jobSeekerSlice = createSlice({
  name: 'jobSeeker',
  initialState,
  reducers: {
    addResume: (state, action) => {
      if (state.resumes.length >= MAX_RESUMES) {
        state.error = `Maximum limit of ${MAX_RESUMES} resumes reached. Remove an unsubmitted resume to upload a new one.`
        return
      }

      const newResume = {
        ...action.payload,
        appliedJobIds: action.payload.appliedJobIds || [],
        isPrimary: state.resumes.length === 0 ? true : Boolean(action.payload.isPrimary),
      }

      if (newResume.isPrimary) {
        state.resumes.forEach((r) => {
          r.isPrimary = false
        })
      }

      state.resumes.unshift(newResume)
      state.error = null
      state.successMessage = `Resume "${newResume.title}" uploaded successfully (${state.resumes.length}/${MAX_RESUMES} slots used).`
    },

    setJobSeekerError: (state, action) => {
      state.error = action.payload
    },

    clearJobSeekerError: (state) => {
      state.error = null
    },

    clearJobSeekerSuccess: (state) => {
      state.successMessage = null
    },
  },

  extraReducers: (builder) => {
    // fetchJobsPage
    builder.addCase(fetchJobsPage.pending, (state, action) => {
      state.jobsLoading = true
      state.jobsRequestId = action.meta.requestId
      state.error = null
    })
    builder.addCase(fetchJobsPage.fulfilled, (state, action) => {
      if (state.jobsRequestId && state.jobsRequestId !== action.meta.requestId) {
        return
      }
      state.jobsLoading = false
      state.jobsRequestId = null
      state.activeJobs = action.payload.items
      state.jobsPagination = action.payload.pagination
    })
    builder.addCase(fetchJobsPage.rejected, (state, action) => {
      if (state.jobsRequestId && state.jobsRequestId !== action.meta.requestId) {
        return
      }
      state.jobsLoading = false
      state.jobsRequestId = null
      state.error = action.payload || 'Failed to load jobs'
    })

    // fetchJobSeekerData
    builder.addCase(fetchJobSeekerData.pending, (state) => {
      state.loading = true
      state.error = null
    })
    builder.addCase(fetchJobSeekerData.fulfilled, (state, action) => {
      state.loading = false
      state.lastFetched = Date.now()
      state.activeJobs = action.payload.activeJobs
      state.jobsPagination = action.payload.jobsPagination
      state.applications = action.payload.applications

      const applications = Array.isArray(action.payload.applications)
        ? action.payload.applications
        : []

      // If backend returns real uploaded resumes, sync them
      if (Array.isArray(action.payload.backendResumes)) {
        state.resumes = action.payload.backendResumes.map((br) => {
          const parsedSkills = Array.isArray(br.parsedData?.skills)
            ? br.parsedData.skills.map((s) => (typeof s === 'string' ? s : s?.name)).filter(Boolean)
            : []

          const appliedJobIds = applications
            .filter((a) => a.resumeId === br.id)
            .map((a) => a.jobId)

          return {
            id: br.id,
            title: br.title,
            fileName: br.fileName,
            fileUrl: br.fileUrl,
            fileSize: br.fileSize,
            targetRole: br.targetRole || '',
            isPrimary: br.isPrimary,
            parseStatus: br.parseStatus,
            parsedData: br.parsedData || null,
            skills: parsedSkills,
            uploadedAt: new Date(br.createdAt).toLocaleDateString(),
            appliedJobIds,
          }
        })
      }
    })
    builder.addCase(fetchJobSeekerData.rejected, (state, action) => {
      state.loading = false
      state.error = action.payload || 'Failed to fetch job seeker data'
    })

    // deleteResumeAsync
    builder.addCase(deleteResumeAsync.fulfilled, (state, action) => {
      const resumeId = action.payload
      const target = state.resumes.find((r) => r.id === resumeId)
      state.resumes = state.resumes.filter((r) => r.id !== resumeId)

      if (target?.isPrimary && state.resumes.length > 0) {
        state.resumes[0].isPrimary = true
      }

      state.lastFetched = null
      state.error = null
      state.successMessage = `Resume deleted (${state.resumes.length}/${MAX_RESUMES} slots used).`
    })
    builder.addCase(deleteResumeAsync.rejected, (state, action) => {
      state.error = action.payload || 'Failed to delete resume'
    })

    // setPrimaryResumeAsync
    builder.addCase(setPrimaryResumeAsync.fulfilled, (state, action) => {
      const resumeId = action.payload
      state.resumes.forEach((r) => {
        r.isPrimary = r.id === resumeId
      })
      state.lastFetched = null
      state.error = null
    })
    builder.addCase(setPrimaryResumeAsync.rejected, (state, action) => {
      state.error = action.payload || 'Failed to set primary resume'
    })

    // withdrawApplicationAsync
    builder.addCase(withdrawApplicationAsync.fulfilled, (state, action) => {
      const { applicationId, reason } = action.payload
      const app = state.applications.find((a) => a.id === applicationId)
      if (app) {
        app.status = 'WITHDRAWN'
        app.withdrawalReason = reason || 'Withdrawn by applicant'
        app.withdrawnAt = new Date().toISOString()
      }
      state.successMessage =
        'Application withdrawn.'
    })
    builder.addCase(withdrawApplicationAsync.rejected, (state, action) => {
      state.error = action.payload || 'Failed to withdraw application'
    })

    // savePersonalNoteAsync
    builder.addCase(savePersonalNoteAsync.fulfilled, (state, action) => {
      const { applicationId, personalNote } = action.payload
      const app = state.applications.find((a) => a.id === applicationId)
      if (app) {
        app.personalNote = personalNote
      }
    })
    builder.addCase(savePersonalNoteAsync.rejected, (state, action) => {
      state.error = action.payload || 'Failed to save note'
    })

    // applyToJobAsync
    builder.addCase(applyToJobAsync.pending, (state, action) => {
      state.applyingJobId = action.meta.arg.jobId
      state.error = null
    })
    builder.addCase(applyToJobAsync.fulfilled, (state, action) => {
      state.applyingJobId = null
      const { application, jobId, resumeId } = action.payload

      // Enrich application with local resumeId reference
      const enrichedApp = {
        ...application,
        resumeId,
      }
      state.applications.unshift(enrichedApp)

      // Mark the resume as locked to this jobId
      const targetResume = state.resumes.find((r) => r.id === resumeId)
      if (targetResume) {
        targetResume.appliedJobIds = Array.from(new Set([...(targetResume.appliedJobIds || []), jobId]))
      }

      state.successMessage =
        'Application submitted! Your profile is now with the hiring team for review.'
    })
    builder.addCase(applyToJobAsync.rejected, (state, action) => {
      state.applyingJobId = null
      state.error = action.payload || 'Failed to apply'
    })

    // Clear job seeker cache on logout
    builder.addCase(logoutUser.pending, () => initialState)
    builder.addCase(clearAuth, () => initialState)
  },
})

export const {
  addResume,
  setJobSeekerError,
  clearJobSeekerError,
  clearJobSeekerSuccess,
} = jobSeekerSlice.actions

export default jobSeekerSlice.reducer
