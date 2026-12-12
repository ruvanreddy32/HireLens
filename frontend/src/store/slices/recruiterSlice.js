import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { api } from '../../services/api'
import { getMatchTier } from '../../utils/scoring'
import { toBackendStatus, toUIStatus } from '../../utils/applicationStatus'
import { logoutUser, clearAuth } from './authSlice'

export { toBackendStatus, toUIStatus }

function editorRankingConfig(values) {
  if (!values.presetKey || values.presetKey === 'custom') return values.rankingConfig
  return { preset: values.presetKey }
}

export const refreshJobRanking = createAsyncThunk(
  'recruiter/refreshJobRanking',
  async (jobId, { rejectWithValue }) => {
    try {
      return await api.getJobRanking(jobId)
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load candidate ranking')
    }
  },
)

// Async Thunks
export const fetchRecruiterData = createAsyncThunk(
  'recruiter/fetchRecruiterData',
  async (force, { rejectWithValue, dispatch }) => {
    try {
      const rawJobs = await api.getRecruiterJobs()
      const allCandidates = []

      // Fetch applications for each job in parallel
      const enrichedJobs = await Promise.all(
        rawJobs.map(async (job) => {
          try {
            const [apps] = await Promise.all([
              api.getJobApplications(job.id),
              dispatch(refreshJobRanking(job.id)),
            ])

            // Normalize each application
            const jobCandidates = apps.map((app) => {
              const parsed = app.parsedInfo || {}
              const initials = app.applicant?.name
                ? app.applicant.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                : 'U'

              const evalAudit = parsed.evaluation?.pillar_details?.skills?.audit || {}
              const evalSummary = parsed.evaluation?.executive_summary || {}
              const matchedSkills = evalAudit.matched_required || parsed.matchedSkills || []
              const missingSkills = evalAudit.missing_required || parsed.missingSkills || []
              const expYears = parsed.total_experience_months
                ? Math.round((parsed.total_experience_months / 12) * 10) / 10
                : (typeof parsed.yearsExp === 'number' ? parsed.yearsExp : 0)

              const topRole = parsed.experience_entries?.[0]
              const companyName = topRole?.company
                ? topRole.company.split('\n')[0].split(',')[0].trim()
                : (parsed.company || 'Not specified')

              const links = parsed.metadata?.links || {}

              return {
                id: app.id,
                applicantId: app.applicantId,
                jobId: app.jobId,
                name: app.applicant?.name || 'Candidate',
                email: app.applicant?.email || '',
                status: toUIStatus(app.status),
                backendStatus: app.status,
                initials,
                avatarColor: parsed.avatarColor || 'bg-blue-100 text-blue-700',
                role: topRole?.title || parsed.role || 'Applicant',
                company: companyName,
                yearsExp: expYears,
                location: parsed.location || 'Not specified',
                phone: parsed.phone || '',
                portfolioUrl: parsed.portfolioUrl || null,
                githubUrl: links.github || parsed.githubUrl || app.applicant?.githubProfile?.profile_url || parsed.github_telemetry?.profile_url || null,
                linkedinUrl: links.linkedin || parsed.linkedinUrl || null,
                githubProfile: app.applicant?.githubProfile || parsed.github_telemetry || null,
                github_telemetry: parsed.github_telemetry || app.applicant?.githubProfile || null,
                parsedInfo: parsed,
                isSelected: false,
                pillarScores: {
                  skills: Math.round(typeof app.skillsScore === 'number' ? app.skillsScore : (parsed.evaluation?.pillar_scores?.skills ?? 0)),
                  experience: Math.round(typeof app.experienceScore === 'number' ? app.experienceScore : (parsed.evaluation?.pillar_scores?.experience ?? 0)),
                  projects: Math.round(typeof app.projectScore === 'number' ? app.projectScore : (parsed.evaluation?.pillar_scores?.projects ?? 0)),
                  proof_of_work: Math.round(typeof app.proofOfWorkScore === 'number' ? app.proofOfWorkScore : (parsed.evaluation?.pillar_scores?.proof_of_work ?? 0)),
                },
                proofOfWorkDetails: parsed.proofOfWorkDetails || (() => {
                  const powPillar = parsed.evaluation?.pillar_details?.proof_of_work || {}
                  const sub = powPillar.sub_scores || {}
                  const evidence = powPillar.evidence || {}
                  const ghVerification = evidence.github_verification || null
                  const ghTelemetry = parsed.github_telemetry || app.applicant?.githubProfile || null

                  const verifiedLinks = []
                  if (ghTelemetry?.profile_url) {
                    verifiedLinks.push({
                      label: `Verified GitHub (@${ghTelemetry.github_username})`,
                      url: ghTelemetry.profile_url,
                      verified: true,
                    })
                  } else if (links.github) {
                    verifiedLinks.push({ label: 'GitHub Repository', url: links.github })
                  }
                  if (links.linkedin) verifiedLinks.push({ label: 'LinkedIn Profile', url: links.linkedin })
                  if (parsed.portfolioUrl) verifiedLinks.push({ label: 'Portfolio / Personal Website', url: parsed.portfolioUrl })
                  if (Array.isArray(evidence.live_demos)) {
                    evidence.live_demos.forEach((d) => {
                      const url = typeof d === 'string' ? d : d?.url
                      const label = typeof d === 'string' ? d : (d?.label || d?.url || '')
                      if (url) verifiedLinks.push({ label: `Live Demo: ${label}`, url })
                    })
                  }
                  if (Array.isArray(evidence.project_repos)) {
                    evidence.project_repos.forEach((r) => {
                      const url = typeof r === 'string' ? r : r?.url
                      const label = typeof r === 'string' ? r : (r?.label || r?.url || '')
                      const isVerified = Boolean(
                        label &&
                        ghVerification?.verified_projects?.some(
                          (vp) => typeof vp === 'string' && vp.toLowerCase().includes(label.toLowerCase())
                        )
                      )
                      if (url) verifiedLinks.push({ label: `Project Repo: ${label}`, url, isVerified })
                    })
                  }

                  return {
                    codeRepos: Math.round(typeof sub.code_repos === 'number' ? sub.code_repos : 0),
                    liveDeployments: Math.round(typeof sub.live_deployments === 'number' ? sub.live_deployments : 0),
                    problemSolving: Math.round(typeof sub.problem_solving === 'number' ? sub.problem_solving : 0),
                    hackathons: Math.round(typeof sub.hackathons === 'number' ? sub.hackathons : 0),
                    verifiedLinks,
                    githubVerification: ghVerification,
                    githubTelemetry: ghTelemetry,
                  }
                })(),
                matchedSkills,
                missingSkills,
                bonusSkills: evalAudit.matched_preferred || parsed.bonusSkills || [],
                experienceHistory: parsed.experience_entries || parsed.experienceHistory || [],
                education: Array.isArray(parsed.education) && parsed.education[0]
                  ? `${parsed.education[0].degree || 'Degree'} from ${parsed.education[0].institution || 'University'}`
                  : (typeof parsed.education === 'string' && parsed.education ? parsed.education : 'Not specified'),
                aiSummary: parsed.aiSummary || {
                  whatHappened: evalSummary.recommendation || `Evaluated for ${job.title} based on submitted resume.`,
                  why: evalSummary.top_strengths?.join('. ') || `Resume matched candidate experience and skills against ${job.title} requirements.`,
                  whatItMeans: evalSummary.potential_risks?.join('. ') || `Review candidate's projects and verified links to confirm fit.`,
                  suggestedQuestions: [
                    `Walk us through the architecture of your most impactful project.`,
                  ],
                },
                notes: Array.isArray(app.notes) ? app.notes : (parsed.notes || []),
              }
            })

            allCandidates.push(...jobCandidates)

            const activeApps = apps.filter((a) => a.status !== 'WITHDRAWN')
            const applied = activeApps.filter((a) => a.status === 'APPLIED' || a.status === 'PROCESSING').length
            const underReview = activeApps.filter((a) => a.status === 'REVIEWING').length
            const shortlisted = activeApps.filter((a) => a.status === 'SHORTLISTED').length
            const inInterview = activeApps.filter((a) => a.status === 'INTERVIEWING').length
            const rejected = activeApps.filter((a) => a.status === 'REJECTED').length

            const jobStatus = job.status || (job.isActive ? 'ACTIVE' : 'PAUSED')
            return {
              ...job,
              department: job.department || 'Engineering',
              status: jobStatus,
              isActive: jobStatus === 'ACTIVE',
              applicantsTotal: activeApps.length,
              applied,
              underReview,
              shortlisted,
              inInterview,
              rejected,
              presetKey: job.rankingConfig?.preset || 'balanced',
            }
          } catch {
            const jobStatus = job.status || (job.isActive ? 'ACTIVE' : 'PAUSED')
            return {
              ...job,
              department: job.department || 'Engineering',
              status: jobStatus,
              isActive: jobStatus === 'ACTIVE',
              applicantsTotal: 0,
              applied: 0,
              underReview: 0,
              shortlisted: 0,
              inInterview: 0,
              rejected: 0,
              presetKey: job.rankingConfig?.preset || 'balanced',
            }
          }
        })
      )

      return { jobs: enrichedJobs, candidates: allCandidates }
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to fetch recruiter data from backend')
    }
  },
  {
    condition: (force, { getState }) => {
      const { recruiter } = getState()
      if (recruiter.loading) return false
      if (!force && recruiter.jobs && recruiter.jobs.length > 0) return false
      return true
    },
  }
)

export const createJobBackend = createAsyncThunk(
  'recruiter/createJobBackend',
  async (jobData, { rejectWithValue }) => {
    try {
      const targetStatus = jobData.status || (jobData.isActive === false ? 'PAUSED' : 'ACTIVE')
      // Map UI payload to backend CreateJob schema
      const payload = {
        title: jobData.title,
        description: jobData.description || '',
        location: jobData.location || '',
        workMode: (jobData.workMode || 'REMOTE').toUpperCase(),
        employmentType: (jobData.employmentType || 'FULL_TIME').toUpperCase().replace('-', '_'),
        minExperience: parseInt(jobData.minExperience) || 0,
        maxExperience: jobData.maxExperience ? parseInt(jobData.maxExperience) : undefined,
        education: jobData.education || undefined,
        requiredSkills: jobData.requiredSkills || [],
        preferredSkills: jobData.preferredSkills || [],
        minSalary: jobData.minSalary ? parseInt(jobData.minSalary) : undefined,
        maxSalary: jobData.maxSalary ? parseInt(jobData.maxSalary) : undefined,
        rankingConfig: editorRankingConfig(jobData),
        status: targetStatus,
        isActive: targetStatus === 'ACTIVE',
      }

      const created = await api.createJob(payload)
      const finalStatus = created.status || targetStatus
      return {
        ...created,
        status: finalStatus,
        isActive: finalStatus === 'ACTIVE',
        applicantsTotal: 0,
        applied: 0,
        shortlisted: 0,
        inInterview: 0,
        underReview: 0,
        rejected: 0,
        presetKey: created.rankingConfig?.preset || 'balanced',
      }
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to create job')
    }
  }
)

export const updateJobBackend = createAsyncThunk(
  'recruiter/updateJobBackend',
  async ({ jobId, updates }, { rejectWithValue, dispatch }) => {
    try {
      const payload = {}
      const config = editorRankingConfig(updates)
      if (config) payload.rankingConfig = config
      if (updates.title !== undefined) payload.title = updates.title
      if (updates.description !== undefined) payload.description = updates.description
      if (updates.location !== undefined) payload.location = updates.location
      if (updates.workMode) payload.workMode = updates.workMode.toUpperCase()
      if (updates.employmentType)
        payload.employmentType = updates.employmentType.toUpperCase().replace('-', '_')
      if (updates.minExperience !== undefined) payload.minExperience = parseInt(updates.minExperience)
      if (updates.maxExperience !== undefined) payload.maxExperience = parseInt(updates.maxExperience)
      if (updates.minSalary !== undefined) payload.minSalary = parseInt(updates.minSalary)
      if (updates.maxSalary !== undefined) payload.maxSalary = parseInt(updates.maxSalary)
      if (updates.education !== undefined) payload.education = updates.education
      if (updates.requiredSkills !== undefined) payload.requiredSkills = updates.requiredSkills
      if (updates.preferredSkills !== undefined) payload.preferredSkills = updates.preferredSkills
      if (updates.status !== undefined) {
        payload.status = updates.status
        payload.isActive = updates.status === 'ACTIVE'
      } else if (updates.isActive !== undefined) {
        payload.isActive = updates.isActive
        payload.status = updates.isActive ? 'ACTIVE' : 'PAUSED'
      }

      const updated = await api.updateJob(jobId, payload)
      const ranking = config ? await dispatch(refreshJobRanking(jobId)) : null
      return { jobId, updated, rankingError: ranking?.error ? ranking.payload : null }
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to update job')
    }
  }
)

export const deleteJobBackend = createAsyncThunk(
  'recruiter/deleteJobBackend',
  async (jobId, { rejectWithValue }) => {
    try {
      await api.deleteJob(jobId)
      return jobId
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to delete job')
    }
  }
)

export const changeApplicationStatusBackend = createAsyncThunk(
  'recruiter/changeApplicationStatusBackend',
  async ({ jobId, applicationId, status }, { rejectWithValue, dispatch }) => {
    try {
      const backendStatus = toBackendStatus(status)
      await api.changeApplicationStatus(jobId, applicationId, backendStatus)
      dispatch(refreshJobRanking(jobId))
      return { applicationId, status: toUIStatus(backendStatus), backendStatus }
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to update candidate status')
    }
  }
)

const initialState = {
  jobs: [],
  rankings: {},
  rankingErrors: {},
  rankingRequests: {},
  candidates: [],
  selectedJobId: null,
  loading: false,
  error: null,

  // Macro scoring preset & weights (DD03)

  // Filters
  searchTerm: '',
  filterScoreTier: 'all',
  filterStatus: 'all',

  // Comparison drawer/modal
  comparedCandidateIds: [],
}

export const recruiterSlice = createSlice({
  name: 'recruiter',
  initialState,
  reducers: {
    setSelectedJobId: (state, action) => {
      state.selectedJobId = action.payload
    },
    setSearchTerm: (state, action) => {
      state.searchTerm = action.payload
    },
    setFilterScoreTier: (state, action) => {
      state.filterScoreTier = action.payload
    },
    setFilterStatus: (state, action) => {
      state.filterStatus = action.payload
    },

    addCandidateNote: (state, action) => {
      const { candidateId, noteText, author = 'Recruiter' } = action.payload
      const candidate = state.candidates.find((c) => c.id === candidateId)
      if (candidate) {
        const newNote = {
          id: `n_${Date.now()}`,
          author,
          date: 'Just now',
          text: noteText,
        }
        candidate.notes = [newNote, ...(candidate.notes || [])]
      }
    },

    toggleCandidateSelection: (state, action) => {
      const candidateId = action.payload
      const candidate = state.candidates.find((c) => c.id === candidateId)
      if (candidate) {
        candidate.isSelected = !candidate.isSelected
      }
    },

    selectAllCandidates: (state, action) => {
      const { jobId, select = true } = action.payload
      state.candidates.forEach((c) => {
        if (!jobId || jobId === 'all' || c.jobId === jobId) {
          c.isSelected = select
        }
      })
    },

    toggleCompareCandidate: (state, action) => {
      const candidateId = action.payload
      if (state.comparedCandidateIds.includes(candidateId)) {
        state.comparedCandidateIds = state.comparedCandidateIds.filter((id) => id !== candidateId)
      } else {
        if (state.comparedCandidateIds.length >= 3) {
          state.comparedCandidateIds = [...state.comparedCandidateIds.slice(1), candidateId]
        } else {
          state.comparedCandidateIds.push(candidateId)
        }
      }
    },

    clearComparison: (state) => {
      state.comparedCandidateIds = []
    },
  },

  extraReducers: (builder) => {
    builder.addCase(refreshJobRanking.pending, (state, action) => {
      state.rankingRequests[action.meta.arg] = action.meta.requestId
    })
    builder.addCase(refreshJobRanking.fulfilled, (state, action) => {
      const jobId = action.meta.arg
      if (state.rankingRequests[jobId] !== action.meta.requestId) return
      state.rankings[jobId] = action.payload
      delete state.rankingErrors[jobId]
      delete state.rankingRequests[jobId]
    })
    builder.addCase(refreshJobRanking.rejected, (state, action) => {
      const jobId = action.meta.arg
      if (state.rankingRequests[jobId] !== action.meta.requestId) return
      state.rankingErrors[jobId] = action.payload || 'Failed to load candidate ranking'
      delete state.rankingRequests[jobId]
    })

    // fetchRecruiterData
    builder.addCase(fetchRecruiterData.pending, (state) => {
      state.loading = true
      state.error = null
    })
    builder.addCase(fetchRecruiterData.fulfilled, (state, action) => {
      state.loading = false
      state.jobs = action.payload.jobs
      state.candidates = action.payload.candidates
      if (!state.selectedJobId && action.payload.jobs.length > 0) {
        state.selectedJobId = action.payload.jobs[0].id
      }
      state.error = null
    })
    builder.addCase(fetchRecruiterData.rejected, (state, action) => {
      state.loading = false
      state.error = action.payload || 'Failed to load backend recruiter data'
    })

    // createJobBackend
    builder.addCase(createJobBackend.fulfilled, (state, action) => {
      state.jobs.unshift(action.payload)
      state.selectedJobId = action.payload.id
    })

    // updateJobBackend
    builder.addCase(updateJobBackend.fulfilled, (state, action) => {
      const { jobId, updated } = action.payload
      const index = state.jobs.findIndex((j) => j.id === jobId)
      if (index !== -1) {
        const nextStatus = updated.status || (updated.isActive !== undefined ? (updated.isActive ? 'ACTIVE' : 'PAUSED') : state.jobs[index].status)
        const isActive = nextStatus === 'ACTIVE'
        state.jobs[index] = {
          ...state.jobs[index],
          ...updated,
          presetKey: updated.rankingConfig?.preset ?? state.jobs[index].presetKey,
          isActive,
          status: nextStatus,
        }
      }
    })

    // deleteJobBackend
    builder.addCase(deleteJobBackend.fulfilled, (state, action) => {
      const jobId = action.payload
      delete state.rankings[jobId]
      delete state.rankingErrors[jobId]
      delete state.rankingRequests[jobId]
      state.jobs = state.jobs.filter((j) => j.id !== jobId)
      state.candidates = state.candidates.filter((c) => c.jobId !== jobId)
      if (state.selectedJobId === jobId) {
        state.selectedJobId = state.jobs[0]?.id || null
      }
    })

    // changeApplicationStatusBackend
    builder.addCase(changeApplicationStatusBackend.fulfilled, (state, action) => {
      const { applicationId, status, backendStatus } = action.payload
      const candidate = state.candidates.find((c) => c.id === applicationId)
      if (candidate) {
        candidate.status = status
        candidate.backendStatus = backendStatus
        const job = state.jobs.find((j) => j.id === candidate.jobId)
        if (job) {
          const jobApps = state.candidates.filter((c) => c.jobId === job.id)
          job.applied = jobApps.filter((c) => c.status === 'Applied' || c.status === 'Evaluating').length
          job.underReview = jobApps.filter((c) => c.status === 'Under Review').length
          job.shortlisted = jobApps.filter((c) => c.status === 'Shortlisted').length
          job.inInterview = jobApps.filter((c) => c.status === 'Interviewing').length
          job.rejected = jobApps.filter((c) => c.status === 'Rejected').length
        }
      }
      state.error = null
    })
    builder.addCase(changeApplicationStatusBackend.rejected, (state, action) => {
      state.error = action.payload || 'Failed to update candidate status'
    })

    // Clear recruiter cache on logout
    builder.addCase(logoutUser.pending, () => initialState)
    builder.addCase(clearAuth, () => initialState)
  },
})

export const {
  setSelectedJobId,
  setSearchTerm,
  setFilterScoreTier,
  setFilterStatus,
  addCandidateNote,
  toggleCandidateSelection,
  selectAllCandidates,
  toggleCompareCandidate,
  clearComparison,
} = recruiterSlice.actions

// Selectors
export function withJobRanking(candidate, row) {
  const closed = ['REJECTED', 'WITHDRAWN'].includes(candidate.backendStatus)
  return {
    ...candidate,
    rank: closed ? null : row?.rank ?? null,
    overallScore: row?.matchScore ?? null,
    evaluationStatus: row?.evaluationStatus ?? (candidate.backendStatus === 'PROCESSING' ? 'pending' : 'unscored'),
    failedSections: row?.failedSections ?? [],
    tierCode: row?.tier ?? null,
    tierInfo: getMatchTier(row?.tier),
    aiSummary: {
      ...candidate.aiSummary,
      whatHappened: row?.recommendation ?? 'A ranked evaluation is unavailable.',
    },
  }
}

export const selectRankedCandidates = (state, targetJobId = null) => {
  const recruiter = state.recruiter
  const selected = targetJobId || recruiter.selectedJobId
  const jobs = !selected || selected === 'all' ? recruiter.jobs : recruiter.jobs.filter((job) => job.id === selected)
  return jobs.flatMap((job) => {
    const candidates = new Map(recruiter.candidates.filter((candidate) => candidate.jobId === job.id)
      .map((candidate) => [candidate.id, candidate]))
    const ordered = []
    for (const row of recruiter.rankings[job.id]?.candidates ?? []) {
      const candidate = candidates.get(row.applicationId)
      if (!candidate) continue
      ordered.push(withJobRanking(candidate, row))
      candidates.delete(row.applicationId)
    }
    ordered.push(...Array.from(candidates.values(), (candidate) => withJobRanking(candidate)))
    return ordered.filter((candidate) => {
      if (recruiter.filterStatus !== 'all' && candidate.status !== recruiter.filterStatus) return false
      if (recruiter.filterScoreTier !== 'all' && candidate.tierCode !== recruiter.filterScoreTier) return false
      const query = recruiter.searchTerm.toLowerCase()
      return !query || [candidate.name, candidate.role, candidate.company, ...candidate.matchedSkills]
        .some((value) => value.toLowerCase().includes(query))
    })
  })
}

export default recruiterSlice.reducer
