import {
  addCandidateNoteSchema,
  applicationNoteResponseSchema,
  applicationNotesListResponseSchema,
  applicationStatusEnumSchema,
  applicationStatusSchema,
  applicationActivitySchema,
  applicationFollowUpSchema,
  applicationPersonalNoteSchema,
  applicationPersonalNoteResponseSchema,
  authResponseSchema,
  authUserSchema,
  createJob,
  githubAuthUrlResponseSchema,
  jobApplicationResponseSchema,
  jobApplicationsListResponseSchema,
  jobResponseSchema,
  jobsListResponseSchema,
  paginatedJobCandidatesResponseSchema,
  paginatedJobsResponseSchema,
  savedJobsListSchema,
  loginSchema,
  parseJobRanking,
  refreshTokenSchema,
  registerSchema,
  resumeResponseSchema,
  resumesListResponseSchema,
  tokenPairResponseSchema,
  updateJobSchema,
  withdrawApplicationSchema,
} from '@hirelens/contracts'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

let refreshPromise = null

function validateRequest(schema, payload) {
  const parsed = schema.safeParse(payload)
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Invalid request payload')
  }
  return parsed.data
}

function parseResponse(schema, data, label) {
  const parsed = schema.safeParse(data)
  if (!parsed.success) {
    throw new Error(`Invalid ${label} response from server`)
  }
  return parsed.data
}

function extractApiError(data, fallback = 'Request failed') {
  if (Array.isArray(data?.message)) {
    return data.message.join(', ')
  }
  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message
  }
  return fallback
}

async function parseJsonSafe(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise
  const refreshToken = localStorage.getItem('hirelens_refresh_token')
  if (!refreshToken) return null

  refreshPromise = (async () => {
    try {
      const refreshResponse = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      })

      if (!refreshResponse.ok) {
        localStorage.removeItem('hirelens_token')
        localStorage.removeItem('hirelens_refresh_token')
        return null
      }

      const refreshData = await parseJsonSafe(refreshResponse)
      if (refreshData?.accessToken) {
        localStorage.setItem('hirelens_token', refreshData.accessToken)
      }
      if (refreshData?.refreshToken) {
        localStorage.setItem('hirelens_refresh_token', refreshData.refreshToken)
      }
      return refreshData?.accessToken || null
    } catch {
      localStorage.removeItem('hirelens_token')
      localStorage.removeItem('hirelens_refresh_token')
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

async function fetchWithAuth(endpoint, options = {}, { isJson = true, isRetry = false } = {}) {
  const token = localStorage.getItem('hirelens_token')
  const headers = {
    ...(isJson ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  })

  if (
    response.status === 401 &&
    !isRetry &&
    !endpoint.startsWith('/auth/login') &&
    !endpoint.startsWith('/auth/refresh') &&
    !endpoint.startsWith('/auth/logout')
  ) {
    const newToken = await refreshAccessToken()
    if (newToken) {
      return fetchWithAuth(
        endpoint,
        {
          ...options,
          headers: {
            ...options.headers,
            Authorization: `Bearer ${newToken}`,
          },
        },
        { isJson, isRetry: true }
      )
    }
  }

  return response
}

async function request(endpoint, options = {}) {
  const response = await fetchWithAuth(endpoint, options, { isJson: true })
  const data = await parseJsonSafe(response)

  if (!response.ok) {
    throw new Error(extractApiError(data, 'Request failed'))
  }

  return data
}

async function fetchResumeBlob(endpoint, signal) {
  const response = await fetchWithAuth(endpoint, { signal }, { isJson: false })

  if (!response.ok) {
    const data = await parseJsonSafe(response)
    throw new Error(extractApiError(data, 'Failed to download stored resume file'))
  }

  return response.blob()
}

export const api = {
  // Auth
  login: async ({ email, password }) => {
    const body = validateRequest(loginSchema, { email, password })
    const data = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    })
    return parseResponse(authResponseSchema, data, 'login')
  },

  register: async (userData) => {
    const body = validateRequest(registerSchema, userData)
    const data = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    })
    return parseResponse(authResponseSchema, data, 'registration')
  },

  getMe: async () => {
    const data = await request('/auth/me', {
      method: 'GET',
    })
    return parseResponse(authUserSchema, data, 'user profile')
  },

  refresh: async () => {
    const refreshToken = localStorage.getItem('hirelens_refresh_token')
    if (!refreshToken) throw new Error('No refresh token available')
    const body = validateRequest(refreshTokenSchema, { refreshToken })
    const raw = await request('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify(body),
    })
    const data = parseResponse(tokenPairResponseSchema, raw, 'token refresh')
    if (data?.accessToken) {
      localStorage.setItem('hirelens_token', data.accessToken)
    }
    if (data?.refreshToken) {
      localStorage.setItem('hirelens_refresh_token', data.refreshToken)
    }
    return data
  },

  logout: async () => {
    try {
      await request('/auth/logout', {
        method: 'POST',
      })
    } catch {
      // Ignore network errors during logout
    } finally {
      localStorage.removeItem('hirelens_token')
      localStorage.removeItem('hirelens_refresh_token')
    }
  },

  // GitHub OAuth & Proof of Work
  getGithubAuthUrl: async () => {
    const data = await request('/auth/github', {
      method: 'GET',
    })
    return parseResponse(githubAuthUrlResponseSchema, data, 'GitHub auth URL')
  },

  syncGithub: async () => {
    return request('/auth/github/sync', {
      method: 'POST',
    })
  },

  unlinkGithub: async () => {
    return request('/auth/github/unlink', {
      method: 'DELETE',
    })
  },

  // Recruiter Jobs
  getRecruiterJobs: async () => {
    const data = await request('/jobs/recruiter/jobs', {
      method: 'GET',
    })
    return parseResponse(jobsListResponseSchema, data, 'recruiter jobs')
  },

  getJobById: async (jobId) => {
    const data = await request(`/jobs/${jobId}`, {
      method: 'GET',
    })
    return parseResponse(jobResponseSchema, data, 'job details')
  },

  createJob: async (jobData) => {
    const body = validateRequest(createJob, jobData)
    const data = await request('/jobs', {
      method: 'POST',
      body: JSON.stringify(body),
    })
    return parseResponse(jobResponseSchema, data, 'created job')
  },

  updateJob: async (jobId, jobData) => {
    const body = validateRequest(updateJobSchema, jobData)
    const data = await request(`/jobs/${jobId}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
    return parseResponse(jobResponseSchema, data, 'updated job')
  },

  deleteJob: async (jobId) => {
    return request(`/jobs/${jobId}`, {
      method: 'DELETE',
    })
  },

  // Applications & Candidates
  getJobApplications: async (jobId) => {
    const data = await request(`/jobs/${jobId}/applications`, {
      method: 'GET',
    })
    return parseResponse(jobApplicationsListResponseSchema, data, 'job applications')
  },

  getJobRanking: async (jobId) => parseJobRanking(await request(`/jobs/${jobId}/ranking`, { method: 'GET' })),

  getJobCandidates: async (jobId, params = {}) => {
    const searchParams = new URLSearchParams()
    if (params.page) searchParams.set('page', String(params.page))
    if (params.limit) searchParams.set('limit', String(params.limit))
    if (params.search && params.search.trim()) searchParams.set('search', params.search.trim())
    if (params.status && params.status !== 'all') searchParams.set('status', params.status)
    if (params.tier && params.tier !== 'all') searchParams.set('tier', params.tier)
    const qs = searchParams.toString()
    const data = await request(qs ? `/jobs/${jobId}/candidates?${qs}` : `/jobs/${jobId}/candidates`, {
      method: 'GET',
    })
    return parseResponse(paginatedJobCandidatesResponseSchema, data, 'job candidates')
  },

  getApplicationById: async (jobId, applicationId) => {
    const data = await request(`/jobs/${jobId}/applications/${applicationId}`, {
      method: 'GET',
    })
    return parseResponse(jobApplicationResponseSchema, data, 'application details')
  },

  changeApplicationStatus: async (jobId, applicationId, status) => {
    const body = validateRequest(applicationStatusSchema, { status })
    const data = await request(`/jobs/${jobId}/applications/${applicationId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
    if (!data || typeof data.id !== 'string' || !applicationStatusEnumSchema.safeParse(data.status).success) {
      throw new Error('Invalid application status response from server')
    }
    return data
  },

  // Job Seeker endpoints
  getActiveJobs: async (params = {}) => {
    const searchParams = new URLSearchParams()
    if (params.page) searchParams.set('page', String(params.page))
    if (params.limit) searchParams.set('limit', String(params.limit))
    if (params.search && params.search.trim()) searchParams.set('search', params.search.trim())
    if (params.workMode && params.workMode !== 'ALL') searchParams.set('workMode', params.workMode)
    if (params.sortBy) searchParams.set('sortBy', params.sortBy)

    const qs = searchParams.toString()
    const data = await request(qs ? `/jobs?${qs}` : '/jobs', {
      method: 'GET',
    })
    return parseResponse(paginatedJobsResponseSchema, data, 'active jobs')
  },

  getSavedJobs: async () => {
    const data = await request('/jobs/saved', { method: 'GET' })
    return parseResponse(savedJobsListSchema, data, 'saved jobs')
  },

  setJobSaved: ({ jobId, saved }) =>
    request(`/jobs/${jobId}/saved`, { method: saved ? 'PUT' : 'DELETE' }),

  getApplicationActivity: async () => {
    const data = await request('/jobs/applications/activity')
    return parseResponse(applicationActivitySchema, data, 'application activity')
  },

  setFollowUp: async ({ applicationId, dueOn }) => {
    const body = validateRequest(applicationFollowUpSchema, { dueOn })
    const data = await request(`/jobs/applications/${applicationId}/follow-up`, {
      method: 'PUT', body: JSON.stringify(body),
    })
    return parseResponse(applicationFollowUpSchema, data, 'follow-up reminder')
  },

  setPersonalNote: async ({ applicationId, noteText }) => {
    const body = validateRequest(applicationPersonalNoteSchema, { noteText })
    const data = await request(`/jobs/applications/${applicationId}/personal-note`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
    if (data === null) return null
    return parseResponse(applicationPersonalNoteResponseSchema, data, 'personal note')
  },

  getMyApplications: async () => {
    const data = await request('/jobs/applications/me', {
      method: 'GET',
    })
    return parseResponse(jobApplicationsListResponseSchema, data, 'my applications')
  },

  withdrawApplication: async (applicationId, reason) => {
    const body = validateRequest(withdrawApplicationSchema, { reason })
    const data = await request(`/jobs/applications/${applicationId}/withdraw`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
    return parseResponse(jobApplicationResponseSchema, data, 'withdrawn application')
  },

  applyToJob: async (jobId, payload) => {
    const formData = new FormData()

    let file = null
    let resumeId = null

    if (payload instanceof File || (payload && typeof payload.name === 'string' && payload.size !== undefined)) {
      file = payload
    } else if (payload && typeof payload === 'object') {
      file = payload.file
      resumeId = payload.resumeId
    }

    if (resumeId) {
      formData.append('resumeId', resumeId)
    }
    if (file) {
      formData.append('resume', file)
    }

    const response = await fetchWithAuth(`/jobs/${jobId}/apply`, {
      method: 'POST',
      body: formData,
    }, { isJson: false })

    const data = await parseJsonSafe(response)

    if (!response.ok) {
      throw new Error(extractApiError(data, 'Failed to apply'))
    }

    return parseResponse(jobApplicationResponseSchema, data, 'job application')
  },

  // Candidate Notes
  addCandidateNote: async (jobId, applicationId, noteText) => {
    const body = validateRequest(addCandidateNoteSchema, { noteText })
    const data = await request(`/jobs/${jobId}/applications/${applicationId}/notes`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
    return parseResponse(applicationNoteResponseSchema, data, 'candidate note')
  },

  getCandidateNotes: async (jobId, applicationId) => {
    const data = await request(`/jobs/${jobId}/applications/${applicationId}/notes`, {
      method: 'GET',
    })
    return parseResponse(applicationNotesListResponseSchema, data, 'candidate notes')
  },

  deleteCandidateNote: async (jobId, applicationId, noteId) => {
    return request(`/jobs/${jobId}/applications/${applicationId}/notes/${noteId}`, {
      method: 'DELETE',
    })
  },

  // Job Seeker Resume Management
  getResumes: async () => {
    const data = await request('/resumes', {
      method: 'GET',
    })
    return parseResponse(resumesListResponseSchema, data, 'resumes')
  },

  uploadResume: async (file, { title, targetRole, isPrimary } = {}) => {
    const formData = new FormData()
    formData.append('file', file)
    if (title) formData.append('title', title)
    if (targetRole) formData.append('targetRole', targetRole)
    if (isPrimary !== undefined) formData.append('isPrimary', String(isPrimary))

    const response = await fetchWithAuth('/resumes/upload', {
      method: 'POST',
      body: formData,
    }, { isJson: false })

    const data = await parseJsonSafe(response)
    if (!response.ok) {
      throw new Error(extractApiError(data, 'Failed to upload resume'))
    }
    return parseResponse(resumeResponseSchema, data, 'uploaded resume')
  },

  setPrimaryResume: async (resumeId) => {
    const data = await request(`/resumes/${resumeId}/primary`, {
      method: 'PATCH',
    })
    return parseResponse(resumeResponseSchema, data, 'primary resume')
  },

  deleteResume: async (resumeId) => {
    return request(`/resumes/${resumeId}`, {
      method: 'DELETE',
    })
  },

  getResumeFileBlob: (resumeId, signal) => {
    return fetchResumeBlob(`/resumes/${encodeURIComponent(resumeId)}/file`, signal)
  },

  getApplicationResumeFileBlob: (jobId, applicationId, signal) => {
    return fetchResumeBlob(
      `/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}/resume`,
      signal,
    )
  },

  getMyApplicationResumeFileBlob: (applicationId, signal) => {
    return fetchResumeBlob(
      `/jobs/applications/${encodeURIComponent(applicationId)}/resume`,
      signal,
    )
  },
}

